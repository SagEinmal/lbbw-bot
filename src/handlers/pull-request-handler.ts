import type { Context, Probot } from "probot";
import { getErrorStatus } from "../utils/http-error.js";
import { hasBotMarker, MARKERS, runOnce, type OnceResult } from "../utils/idempotency.js";

// Both events carry the same pull request data, so one handler serves both.
type PullRequestContext = Context<"pull_request.opened" | "pull_request.ready_for_review">;

export function registerPullRequestHandler(probot: Probot): void {
  const approvePullRequest = async (context: PullRequestContext): Promise<void> => {
    const pullRequest = context.payload.pull_request;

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

    // Draft pull requests are not ready for review. They are handled later,
    // when GitHub sends "ready_for_review".
    if (pullRequest.draft) {
      probot.log.info({ pullRequestNumber: pullRequest.number }, "Ignoring draft pull request");
      return;
    }

    const { owner, repo } = context.repo();
    let result: OnceResult;

    try {
      result = await runOnce(`approval:${owner}/${repo}#${pullRequest.number}`, async () => {
        // Did the bot already approve this pull request? Then a delivery
        // arrived twice (retry, manual redelivery) and there is nothing to do.
        const reviews = await context.octokit.paginate(
          "GET /repos/{owner}/{repo}/pulls/{pull_number}/reviews",
          { owner, repo, pull_number: pullRequest.number, per_page: 100 },
        );

        if (
          reviews.some(
            (review) => review.state === "APPROVED" && hasBotMarker(review, MARKERS.approval),
          )
        ) {
          return "duplicate";
        }

        // Submit an automated approval review.
        await context.octokit.request("POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews", {
          owner,
          repo,
          pull_number: pullRequest.number,
          event: "APPROVE",
          body: [
            "## Automated approval",
            "",
            "This pull request has been automatically approved by the GitHub Issue Bot.",
            "",
            "This approval is based on the configured automation rules and does not represent a manual code review.",
            "Please ensure that all required checks pass and that the changes are reviewed by a maintainer.",
            "",
            MARKERS.approval,
          ].join("\n"),
        });
        return "done";
      });
    } catch (error) {
      const status = getErrorStatus(error);

      // 422 is a rejection of the request itself, for example when the bot
      // would approve its own pull request. Repeating it can never succeed,
      // so it is logged and the delivery counts as handled.
      if (status === 422) {
        probot.log.warn(
          { pullRequestNumber: pullRequest.number, status, err: error },
          "GitHub rejected the approval; not retrying",
        );
        return;
      }

      // Everything else (5xx, rate limit, missing permission, network) is
      // logged and rethrown. Probot then answers the webhook with a failure,
      // GitHub shows the delivery as failed, and it can be redelivered.
      probot.log.error(
        { pullRequestNumber: pullRequest.number, status, err: error },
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
