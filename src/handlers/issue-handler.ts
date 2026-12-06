import type { Probot } from "probot";
import { MARKERS, postCommentOnce } from "../utils/idempotency.js";

export function registerIssueHandler(probot: Probot): void {
  probot.on("issues.opened", async (context) => {
    const issue = context.payload.issue;

    // Ignore pull requests (GitHub also emits issues events for PRs).
    if (issue.pull_request) {
      return;
    }

    const greeting = issue.user
      ? `Hello @${issue.user.login}, thanks for opening this issue!`
      : "Hello, thanks for opening this issue!";

    const message = [
      greeting,
      "",
      "Your issue has been registered. To help us process it efficiently, please make sure that it includes:",
      "",
      "- A clear description of the problem or suggestion",
      "- Steps to reproduce the problem, if applicable",
      "- Expected and actual behavior",
      "- Relevant logs, screenshots or error messages",
      "",
      "The bot has acknowledged your issue. A maintainer will review it when possible.",
    ].join("\n");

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
