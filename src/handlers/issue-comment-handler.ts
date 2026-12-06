import type { Probot } from "probot";
import { buildAckMessage, buildHelpMessage, buildStatusMessage } from "../messages.js";
import { MARKERS, postCommentOnce } from "../utils/idempotency.js";

export function registerIssueCommentHandler(probot: Probot): void {
  probot.on("issue_comment.created", async (context) => {
    const comment = context.payload.comment;
    const issue = context.payload.issue;

    // Ignore comments without a user or comment body.
    if (!comment.user || !comment.body) {
      return;
    }

    // Ignore comments created by bots.
    if (comment.user.type === "Bot") {
      return;
    }

    // Ignore pull request comments.
    if (issue.pull_request) {
      return;
    }

    const command = comment.body.trim().split(/\s+/)[0].toLowerCase();

    let response: string;

    switch (command) {
      case "/help":
        response = buildHelpMessage(comment.user.login);
        break;

      case "/ack":
        response = buildAckMessage(comment.user.login, issue.number);
        break;

      case "/status":
        response = buildStatusMessage(comment.user.login, issue);
        break;

      default:
        return;
    }

    // The marker contains the id of the command comment. A redelivery of the
    // same comment is answered once; a second /help comment gets its own answer.
    const result = await postCommentOnce(
      context.octokit,
      { ...context.repo(), issue_number: issue.number },
      MARKERS.commentReply(comment.id),
      response,
    );

    const logContext = {
      issueNumber: issue.number,
      commentId: comment.id,
      command,
      repository: context.payload.repository.full_name,
    };

    if (result === "duplicate") {
      probot.log.info(logContext, "Skipping duplicate delivery, command already answered");
      return;
    }

    probot.log.info(logContext, "Processed issue comment command");
  });
}
