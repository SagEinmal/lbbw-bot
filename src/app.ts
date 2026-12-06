import type { Probot } from "probot";
import type { ApprovalConfig } from "./config.js";
import { registerIssueCommentHandler } from "./handlers/issue-comment-handler.js";
import { registerIssueHandler } from "./handlers/issue-handler.js";
import { registerPullRequestHandler } from "./handlers/pull-request-handler.js";

export function createApp(config: ApprovalConfig): (probot: Probot) => void {
  return (probot: Probot): void => {
    probot.log.info(
      {
        autoApprove: config.autoApprove,
        approveMode: config.approveMode,
      },
      "GitHub Issue Bot initialized",
    );

    registerIssueHandler(probot);
    registerIssueCommentHandler(probot);
    registerPullRequestHandler(probot, config);
  };
}
