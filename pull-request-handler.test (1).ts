import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerIssueCommentHandler } from "../../src/handlers/issue-comment-handler.js";
import { createFakeGitHub } from "../helpers/fake-github.js";
import { createProbotMock } from "../helpers/probot-mock.js";

type CommentOverrides = {
  id?: number;
  body?: string | null;
  user?: { login: string; type: string } | null;
  pullRequest?: boolean;
};

describe("Issue comment handler", () => {
  const { probot, getHandler } = createProbotMock();
  let github: ReturnType<typeof createFakeGitHub>;

  function createContext(overrides: CommentOverrides = {}) {
    return {
      payload: {
        comment: {
          id: overrides.id ?? 100,
          body: "body" in overrides ? overrides.body : "/help",
          user: "user" in overrides ? overrides.user : { login: "alice", type: "User" },
        },
        issue: {
          number: 42,
          title: "Test issue",
          state: "open",
          created_at: "2026-01-01T00:00:00Z",
          user: { login: "bob" },
          pull_request: overrides.pullRequest ? { url: "https://example.test" } : undefined,
        },
        repository: { full_name: "test-owner/test-repo" },
      },
      repo: () => ({ owner: "test-owner", repo: "test-repo" }),
      octokit: github.octokit,
    };
  }

  async function deliver(overrides: CommentOverrides = {}) {
    await getHandler("issue_comment.created")(createContext(overrides) as never);
  }

  beforeEach(() => {
    github = createFakeGitHub();
    vi.mocked(probot.log.info).mockClear();

    registerIssueCommentHandler(probot);
  });

  describe("commands", () => {
    it("answers /help with the list of commands", async () => {
      await deliver({ body: "/help" });

      expect(github.comments).toHaveLength(1);
      expect(github.comments[0].body).toContain("Available commands");
    });

    it("answers /ack and mentions the author", async () => {
      await deliver({ body: "/ack" });

      expect(github.comments[0].body).toContain("Thanks @alice");
    });

    it("answers /status with issue information", async () => {
      await deliver({ body: "/status" });

      expect(github.comments[0].body).toContain("**Title:** Test issue");
      expect(github.comments[0].body).toContain("**Author:** bob");
    });

    it("only looks at the first word and ignores case", async () => {
      await deliver({ body: "  /HELP please\nthanks" });

      expect(github.comments[0].body).toContain("Available commands");
    });
  });

  describe("comments that are ignored", () => {
    it.each([
      ["a normal comment", { body: "Same problem here." }],
      ["an unknown command", { body: "/unknown" }],
      ["an empty comment", { body: "" }],
      ["a comment without body", { body: null }],
      ["a comment without user", { user: null }],
      ["a comment from a bot", { user: { login: "some-bot[bot]", type: "Bot" } }],
      ["a comment on a pull request", { pullRequest: true }],
    ] as [string, CommentOverrides][])("does not answer %s", async (_name, overrides) => {
      await deliver(overrides);

      expect(github.request).not.toHaveBeenCalled();
    });
  });

  describe("duplicate webhook deliveries", () => {
    it("answers once when the same comment is delivered twice in a row", async () => {
      await deliver({ id: 100 });
      await deliver({ id: 100 });

      expect(github.comments).toHaveLength(1);
      expect(probot.log.info).toHaveBeenCalledWith(
        expect.objectContaining({ commentId: 100 }),
        expect.stringContaining("duplicate"),
      );
    });

    it("answers once when two deliveries are processed at the same time", async () => {
      await Promise.all([deliver({ id: 100 }), deliver({ id: 100 })]);

      expect(github.comments).toHaveLength(1);
    });

    it("still answers a second /help comment, because it is a different comment", async () => {
      await deliver({ id: 100 });
      await deliver({ id: 101 });

      expect(github.comments).toHaveLength(2);
    });

    it("lets a redelivery succeed after the first attempt failed", async () => {
      github.request.mockRejectedValueOnce(
        Object.assign(new Error("Bad Gateway"), { status: 502 }),
      );

      await expect(deliver({ id: 100 })).rejects.toThrow("Bad Gateway");
      await deliver({ id: 100 });

      expect(github.comments).toHaveLength(1);
    });
  });
});
