import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerIssueHandler } from "../../src/handlers/issue-handler.js";
import { createFakeGitHub } from "../helpers/fake-github.js";
import { createProbotMock } from "../helpers/probot-mock.js";

type IssueOverrides = {
  number?: number;
  pull_request?: { url: string };
  user?: { login: string } | null;
};

describe("Issue handler", () => {
  const { probot, getHandler } = createProbotMock();
  const request = vi.fn();
  const paginate = vi.fn();

  function createContext(overrides: IssueOverrides = {}, octokit: object = { request, paginate }) {
    return {
      payload: {
        issue: {
          number: overrides.number ?? 42,
          title: "Test issue",
          pull_request: overrides.pull_request,
          user: overrides.user === undefined ? { login: "alice" } : overrides.user,
        },
        repository: { full_name: "test-owner/test-repo" },
      },
      repo: () => ({ owner: "test-owner", repo: "test-repo" }),
      octokit,
    };
  }

  async function deliver(octokit?: object, overrides: IssueOverrides = {}) {
    await getHandler("issues.opened")(createContext(overrides, octokit) as never);
  }

  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({});
    // No earlier bot comment exists on the issue.
    paginate.mockReset();
    paginate.mockResolvedValue([]);
    vi.mocked(probot.log.info).mockClear();

    registerIssueHandler(probot);
  });

  it("posts a German acknowledgment for a newly opened issue", async () => {
    await deliver();

    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledWith(
      "POST /repos/{owner}/{repo}/issues/{issue_number}/comments",
      expect.objectContaining({
        issue_number: 42,
        body: expect.stringContaining("Hallo @alice,"),
      }),
    );
  });

  it("uses a generic greeting when the issue author is unavailable", async () => {
    await deliver(undefined, { user: null });

    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledWith(
      "POST /repos/{owner}/{repo}/issues/{issue_number}/comments",
      expect.objectContaining({
        issue_number: 42,
        body: expect.stringContaining("Hallo,\n\n"),
      }),
    );

    const body = request.mock.calls[0][1].body;

    expect(body).not.toContain("@undefined");
    expect(body).not.toContain("@null");
  });

  it("includes helpful instructions, available commands and a security notice", async () => {
    await deliver();

    expect(request).toHaveBeenCalledOnce();

    const body = request.mock.calls[0][1].body;

    expect(body).toContain("Vielen Dank für dein Issue!");
    expect(body).toContain("Informationen zur Bearbeitung");
    expect(body).toContain("Schritte zur Reproduktion");
    expect(body).toContain("Softwareversion");
    expect(body).toContain("`/help`");
    expect(body).toContain("`/ack`");
    expect(body).toContain("`/status`");
    expect(body).toContain(
      "keine vertraulichen Informationen oder Zugangsdaten zu veröffentlichen",
    );
    expect(body).toContain("Diese Nachricht wurde automatisch vom GitHub Issue Bot erstellt.");
  });

  it("ignores pull requests", async () => {
    await deliver(undefined, {
      pull_request: { url: "https://api.github.com/repos/test-owner/test-repo/pulls/43" },
    });

    expect(request).not.toHaveBeenCalled();
    expect(paginate).not.toHaveBeenCalled();
  });

  describe("duplicate webhook deliveries", () => {
    it("acknowledges once when the same event is delivered twice in a row", async () => {
      const github = createFakeGitHub();

      await deliver(github.octokit);
      await deliver(github.octokit);

      expect(github.comments).toHaveLength(1);
      expect(probot.log.info).toHaveBeenCalledWith(
        expect.objectContaining({ issueNumber: 42 }),
        expect.stringContaining("duplicate"),
      );
    });

    it("acknowledges once when two deliveries are processed at the same time", async () => {
      const github = createFakeGitHub();

      await Promise.all([deliver(github.octokit), deliver(github.octokit)]);

      expect(github.comments).toHaveLength(1);
    });

    it("acknowledges every issue once", async () => {
      const github = createFakeGitHub();

      await deliver(github.octokit, { number: 1 });
      await deliver(github.octokit, { number: 2 });

      expect(github.comments.map((comment) => comment.issue_number)).toEqual([1, 2]);
    });

    it("lets a redelivery succeed after the first attempt failed", async () => {
      const github = createFakeGitHub();
      github.request.mockRejectedValueOnce(
        Object.assign(new Error("Bad Gateway"), { status: 502 }),
      );

      await expect(deliver(github.octokit)).rejects.toThrow("Bad Gateway");
      expect(github.comments).toHaveLength(0);

      await deliver(github.octokit);
      expect(github.comments).toHaveLength(1);
    });

    it("cannot be silenced by a user who pastes the marker into a comment", async () => {
      const github = createFakeGitHub();
      github.comments.push({
        issue_number: 42,
        user: { type: "User" },
        body: "<!-- github-issue-bot:issue-welcome -->",
      });

      await deliver(github.octokit);

      expect(github.comments).toHaveLength(2);
    });
  });
});
