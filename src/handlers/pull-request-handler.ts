import type { Context, Probot } from "probot";
import type { ApprovalConfig } from "../config.js";
import { buildApprovalMessage } from "../messages.js";
import { getErrorStatus } from "../utils/http-error.js";
import { hasBotMarker, MARKERS, runOnce, type OnceResult } from "../utils/idempotency.js";

// Both events carry the same pull request data, so one handler serves both.
type PullRequestContext = Context<"pull_request.opened" | "pull_request.ready_for_review">;

const TRUSTED_AUTHOR_ASSOCIATIONS = new Set<string>(["OWNER", "MEMBER", "COLLABORATOR"]);

export function registerPullRequestHandler(probot: Probot, config: ApprovalConfig): void {
  const approvePullRequest = async (context: PullRequestContext): Promise<void> => {
    const pullRequest = context.payload.pull_request;

    // Automatic approvals can be disabled without disabling the other bot features.
    if (!config.autoApprove) {
      probot.log.info(
        { pullRequestNumber: pullRequest.number },
        "Automatic pull request approvals are disabled",
      );
      return;
    }

    // Ignore pull requests without a valid author.
    if (!pullRequest.user) {
      probot.log.warn("Ignoring pull request without author information");
      return;
    }

    // Never approve pull requests created by bots.
    if (pullRequest.user.type === "Bot") {
      probot.log.info(
        { pullRequestNumber: pullRequest.number },
        "Ignoring bot-authored pull request",
      );
      return;
    }

    // Draft pull requests are handled when GitHub sends "ready_for_review".
    if (pullRequest.draft) {
      probot.log.info({ pullRequestNumber: pullRequest.number }, "Ignoring draft pull request");
      return;
    }

    // In trusted mode, only approved repository associations are eligible.
    if (
      config.approveMode === "trusted" &&
      !TRUSTED_AUTHOR_ASSOCIATIONS.has(pullRequest.author_association)
    ) {
      probot.log.info(
        {
          pullRequestNumber: pullRequest.number,
          authorAssociation: pullRequest.author_association,
        },
        "Ignoring pull request from an untrusted author",
      );
      return;
    }

    const { owner, repo } = context.repo();
    let result: OnceResult;

    try {
      result = await runOnce(`approval:${owner}/${repo}#${pullRequest.number}`, async () => {
        // Check for an existing automated approval.
        const reviews = await context.octokit.paginate(
          "GET /repos/{owner}/{repo}/pulls/{pull_number}/reviews",
          {
            owner,
            repo,
            pull_number: pullRequest.number,
            per_page: 100,
          },
        );

        if (
          reviews.some(
            (review) => review.state === "APPROVED" && hasBotMarker(review, MARKERS.approval),
          )
        ) {
          return "duplicate";
        }

        const message = buildApprovalMessage(pullRequest.number, config.approveMode);

        // Keep the technical idempotency marker separate from the message.
        const body = `${message}\n\n${MARKERS.approval}`;

        await context.octokit.request("POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews", {
          owner,
          repo,
          pull_number: pullRequest.number,
          event: "APPROVE",
          body,
        });

        return "done";
      });
    } catch (error) {
      const status = getErrorStatus(error);

      // Log and rethrow API failures so failed deliveries can be redelivered.
      probot.log.error(
        {
          pullRequestNumber: pullRequest.number,
          status,
          err: error,
        },
        "Failed to approve pull request",
      );

      throw error;
    }

    const logContext = {
      pullRequestNumber: pullRequest.number,
      repository: context.payload.repository.full_name,
    };

    if (result === "duplicate") {
      probot.log.info(logContext, "Skipping duplicate delivery, already approved");
      return;
    }

    probot.log.info(logContext, "Submitted automated pull request approval");
  };

  probot.on("pull_request.opened", approvePullRequest);
  probot.on("pull_request.ready_for_review", approvePullRequest);
}
