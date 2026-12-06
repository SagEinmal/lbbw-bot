import type { Probot } from "probot";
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
        response = [
          "## Available commands",
          "",
          "- `/help` - Show available commands",
          "- `/ack` - Acknowledge your comment",
          "- `/status` - Show issue information",
        ].join("\n");
        break;

      case "/ack":
        response = `Thanks @${comment.user.login}! Your comment has been acknowledged.`;
        break;

      case "/status":
        response = [
          "## Issue status",
          "",
          `**Title:** ${issue.title}`,
          `**State:** ${issue.state}`,
          `**Created:** ${issue.created_at}`,
          `**Author:** ${issue.user?.login ?? "Unknown"}`,
        ].join("\n");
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
