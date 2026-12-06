import { describe, expect, it } from "vitest";
import { loadApprovalConfig } from "../src/config.js";

describe("loadApprovalConfig", () => {
  it("uses backward-compatible defaults", () => {
    expect(loadApprovalConfig({})).toEqual({
      autoApprove: true,
      approveMode: "all",
    });
  });

  it("supports explicitly enabled automatic approvals", () => {
    expect(
      loadApprovalConfig({
        AUTO_APPROVE: "true",
        APPROVE_MODE: "all",
      }),
    ).toEqual({
      autoApprove: true,
      approveMode: "all",
    });
  });

  it("supports disabled automatic approvals", () => {
    expect(
      loadApprovalConfig({
        AUTO_APPROVE: "false",
      }),
    ).toEqual({
      autoApprove: false,
      approveMode: "all",
    });
  });

  it("supports trusted author mode", () => {
    expect(
      loadApprovalConfig({
        APPROVE_MODE: "trusted",
      }),
    ).toEqual({
      autoApprove: true,
      approveMode: "trusted",
    });
  });

  it("supports disabled approvals in trusted mode", () => {
    expect(
      loadApprovalConfig({
        AUTO_APPROVE: "false",
        APPROVE_MODE: "trusted",
      }),
    ).toEqual({
      autoApprove: false,
      approveMode: "trusted",
    });
  });

  it("normalizes uppercase configuration values", () => {
    expect(
      loadApprovalConfig({
        AUTO_APPROVE: "TRUE",
        APPROVE_MODE: "TRUSTED",
      }),
    ).toEqual({
      autoApprove: true,
      approveMode: "trusted",
    });
  });

  it("trims surrounding whitespace", () => {
    expect(
      loadApprovalConfig({
        AUTO_APPROVE: " false ",
        APPROVE_MODE: " trusted ",
      }),
    ).toEqual({
      autoApprove: false,
      approveMode: "trusted",
    });
  });

  it.each(["yes", "no", "1", "0", "enabled", "", "   "])(
    "rejects invalid AUTO_APPROVE value: %j",
    (value) => {
      expect(() =>
        loadApprovalConfig({
          AUTO_APPROVE: value,
        }),
      ).toThrow('AUTO_APPROVE must be either "true" or "false".');
    },
  );

  it.each(["unknown", "none", "allowlist", "", "   "])(
    "rejects invalid APPROVE_MODE value: %j",
    (value) => {
      expect(() =>
        loadApprovalConfig({
          APPROVE_MODE: value,
        }),
      ).toThrow('APPROVE_MODE must be either "all" or "trusted".');
    },
  );

  it("validates approval mode even when approvals are disabled", () => {
    expect(() =>
      loadApprovalConfig({
        AUTO_APPROVE: "false",
        APPROVE_MODE: "invalid",
      }),
    ).toThrow('APPROVE_MODE must be either "all" or "trusted".');
  });
});
