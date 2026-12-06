export type ApproveMode = "all" | "trusted";

export interface ApprovalConfig {
  readonly autoApprove: boolean;
  readonly approveMode: ApproveMode;
}

export function loadApprovalConfig(env: NodeJS.ProcessEnv = process.env): ApprovalConfig {
  const autoApprove = env.AUTO_APPROVE?.trim().toLowerCase() ?? "true";
  const approveMode = env.APPROVE_MODE?.trim().toLowerCase() ?? "all";

  if (autoApprove !== "true" && autoApprove !== "false") {
    throw new Error('AUTO_APPROVE must be either "true" or "false".');
  }

  if (approveMode !== "all" && approveMode !== "trusted") {
    throw new Error('APPROVE_MODE must be either "all" or "trusted".');
  }

  return {
    autoApprove: autoApprove === "true",
    approveMode,
  };
}
