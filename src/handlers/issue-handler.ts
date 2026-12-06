import type { Probot } from "probot";
import { buildIssueWelcomeMessage } from "../messages.js";
import { MARKERS, postCommentOnce } from "../utils/idempotency.js";

export function registerIssueHandler(probot: Probot): void {
  probot.on("issues.opened", async (context) => {
    const issue = context.payload.issue;

    // Ignore pull requests.
    if (issue.pull_request) {
      return;
    }

    const message = buildIssueWelcomeMessage(issue.user?.login);

    const result = await postCommentOnce(
      context.octokit,
      { ...context.repo(), issue_number: issue.number },
      MARKERS.issueWelcome,
      message,
    );

    const logContext = {
      issueNumber: issue.number,
      repository: context.payload.repository.full_name,
    };

    if (result === "duplicate") {
      probot.log.info(logContext, "Skipping duplicate delivery, issue already acknowledged");
      return;
    }

    probot.log.info(logContext, "Posted automatic issue acknowledgment");
  });
}
