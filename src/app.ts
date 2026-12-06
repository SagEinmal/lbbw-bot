import type { Probot } from "probot";
import { registerIssueCommentHandler } from "./handlers/issue-comment-handler.js";
import { registerIssueHandler } from "./handlers/issue-handler.js";
import { registerPullRequestHandler } from "./handlers/pull-request-handler.js";

export default function app(probot: Probot): void {
  probot.log.info("GitHub Issue Bot initialized");

  registerIssueHandler(probot);
  registerIssueCommentHandler(probot);
  registerPullRequestHandler(probot);
}
