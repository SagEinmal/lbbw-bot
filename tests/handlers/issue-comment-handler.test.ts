import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerIssueCommentHandler } from "../../src/handlers/issue-comment-handler.js";
import { createFakeGitHub } from "../helpers/fake-github.js";
import { createProbotMock } from "../helpers/probot-mock.js";

type CommentOverrides = {
  id?: number;
  body?: string | null;
  user?: { login: string; type: string } | null;
  pullRequest?: boolean;
  issueState?: "open" | "closed";
  issueAuthor?: { login: string } | null;
  issueAssignees?: ({ login: string } | null)[] | null;
  issueLabels?: { name: string }[];
  issueUpdatedAt?: string;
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
          state: overrides.issueState ?? "open",
          created_at: "2026-01-01T00:00:00Z",
          updated_at: overrides.issueUpdatedAt ?? "2026-01-02T12:00:00Z",
          user: "issueAuthor" in overrides ? overrides.issueAuthor : { login: "bob" },
          assignees: "issueAssignees" in overrides ? overrides.issueAssignees : [],
          labels: overrides.issueLabels ?? [],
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
    it("answers /help with the German list of commands", async () => {
      await deliver({ body: "/help" });

      expect(github.comments).toHaveLength(1);

      const body = github.comments[0].body;

      expect(body).toContain("Hilfe – GitHub Issue Bot");
      expect(body).toContain("Hallo @alice,");
      expect(body).toContain("Verfügbare Befehle");
      expect(body).toContain("`/help`");
      expect(body).toContain("`/ack`");
      expect(body).toContain("`/status`");
      expect(body).toContain("Die Groß- und Kleinschreibung spielt dabei keine Rolle.");
    });

    it("answers /ack in German and mentions the author", async () => {
      await deliver({ body: "/ack" });

      expect(github.comments).toHaveLength(1);

      const body = github.comments[0].body;

      expect(body).toContain("Kommentar bestätigt");
      expect(body).toContain("Hallo @alice,");
      expect(body).toContain("dein Kommentar wurde erfolgreich empfangen und bestätigt.");
      expect(body).toContain("**Zugehöriges Issue:** #42");
      expect(body).toContain("`/status`");
      expect(body).toContain("stellt keine inhaltliche Prüfung dar");
    });

    it("answers /status with detailed German issue information", async () => {
      await deliver({ body: "/status" });

      expect(github.comments).toHaveLength(1);

      const body = github.comments[0].body;

      expect(body).toContain("Aktueller Issue-Status");
      expect(body).toContain("Hallo @alice,");
      expect(body).toContain("Issue #42");
      expect(body).toContain("**Titel:** Test issue");
      expect(body).toContain("**Status:** 🟢 Offen");
      expect(body).toContain("**Erstellt von:** bob");
      expect(body).toContain("**Erstellt am:** 2026-01-01T00:00:00Z");
      expect(body).toContain("**Zuletzt aktualisiert:** 2026-01-02T12:00:00Z");
      expect(body).toContain("**Zugewiesen an:** Nicht zugewiesen");
      expect(body).toContain("**Labels:** Keine Labels vorhanden");
      expect(body).toContain("Zeitpunkt des empfangenen GitHub-Events");
    });

    it("only looks at the first word and ignores case", async () => {
      await deliver({ body: "  /HELP please\nthanks" });

      expect(github.comments).toHaveLength(1);
      expect(github.comments[0].body).toContain("Verfügbare Befehle");
    });
  });

  describe("issue status details", () => {
    it("displays the status of a closed issue", async () => {
      await deliver({
        body: "/status",
        issueState: "closed",
      });

      expect(github.comments).toHaveLength(1);
      expect(github.comments[0].body).toContain("**Status:** 🔴 Geschlossen");
    });

    it("displays multiple assignees", async () => {
      await deliver({
        body: "/status",
        issueAssignees: [{ login: "bob" }, { login: "charlie" }],
      });

      expect(github.comments).toHaveLength(1);
      expect(github.comments[0].body).toContain("**Zugewiesen an:** @bob, @charlie");
    });

    it("ignores null entries in the assignee list", async () => {
      await deliver({
        body: "/status",
        issueAssignees: [{ login: "bob" }, null, { login: "charlie" }],
      });

      expect(github.comments).toHaveLength(1);

      const body = github.comments[0].body;

      expect(body).toContain("**Zugewiesen an:** @bob, @charlie");
      expect(body).not.toContain("@null");
      expect(body).not.toContain("@undefined");
    });

    it.each([
      ["an empty list", []],
      ["a null list", null],
      ["a list containing only null entries", [null, null]],
    ] as [string, CommentOverrides["issueAssignees"]][])(
      "displays an unassigned issue for %s",
      async (_name, issueAssignees) => {
        await deliver({
          body: "/status",
          issueAssignees,
        });

        expect(github.comments).toHaveLength(1);
        expect(github.comments[0].body).toContain("**Zugewiesen an:** Nicht zugewiesen");
      },
    );

    it("displays multiple issue labels", async () => {
      await deliver({
        body: "/status",
        issueLabels: [{ name: "bug" }, { name: "investigation" }],
      });

      expect(github.comments).toHaveLength(1);
      expect(github.comments[0].body).toContain("**Labels:** bug, investigation");
    });

    it("displays a fallback when no labels are available", async () => {
      await deliver({
        body: "/status",
        issueLabels: [],
      });

      expect(github.comments).toHaveLength(1);
      expect(github.comments[0].body).toContain("**Labels:** Keine Labels vorhanden");
    });

    it("displays a fallback when the issue author is unavailable", async () => {
      await deliver({
        body: "/status",
        issueAuthor: null,
      });

      expect(github.comments).toHaveLength(1);
      expect(github.comments[0].body).toContain("**Erstellt von:** Unbekannt");
    });

    it("displays the issue update timestamp", async () => {
      await deliver({
        body: "/status",
        issueUpdatedAt: "2026-12-06T14:30:00Z",
      });

      expect(github.comments).toHaveLength(1);
      expect(github.comments[0].body).toContain("**Zuletzt aktualisiert:** 2026-12-06T14:30:00Z");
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
