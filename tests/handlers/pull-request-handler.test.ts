import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerPullRequestHandler } from "../../src/handlers/pull-request-handler.js";
import { createFakeGitHub } from "../helpers/fake-github.js";
import { createProbotMock } from "../helpers/probot-mock.js";
import type { ApprovalConfig } from "../../src/config.js";

const REVIEWS_ROUTE = "POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews";

const DEFAULT_CONFIG: ApprovalConfig = {
  autoApprove: true,
  approveMode: "all",
};

type PullRequestEvent = "pull_request.opened" | "pull_request.ready_for_review";

type PullRequestOverrides = {
  number?: number;
  draft?: boolean;
  authorAssociation?: string | undefined;
  // `null` simulates a deleted ("ghost") author.
  user?: { login: string; type: string } | null;
};

/** What Octokit throws for a non-2xx answer: an Error with a numeric status. */
function githubError(status: number, message: string): Error {
  return Object.assign(new Error(message), { status });
}

describe("Pull request handler", () => {
  const { probot, getHandler } = createProbotMock();
  const request = vi.fn();
  const paginate = vi.fn();

  /**
   * Builds the smallest context the handler needs. Only the fields the handler
   * actually reads are included, so a test fails if the handler starts relying
   * on something we did not think about.
   */
  function createContext(
    overrides: PullRequestOverrides = {},
    octokit: object = { request, paginate },
  ) {
    return {
      payload: {
        pull_request: {
          number: overrides.number ?? 7,
          draft: overrides.draft ?? false,
          user: "user" in overrides ? overrides.user : { login: "alice", type: "User" },
          author_association:
            "authorAssociation" in overrides ? overrides.authorAssociation : "NONE",
        },
        repository: { full_name: "test-owner/test-repo" },
      },
      repo: () => ({ owner: "test-owner", repo: "test-repo" }),
      octokit,
    };
  }

  async function deliver(
    overrides: PullRequestOverrides = {},
    event: PullRequestEvent = "pull_request.opened",
    octokit?: object,
  ) {
    await getHandler(event)(createContext(overrides, octokit) as never);
  }

  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({});
    // No earlier approval by the bot exists on the pull request.
    paginate.mockReset();
    paginate.mockResolvedValue([]);
    // The probot mock is shared across tests, so clear its call history too.
    vi.mocked(probot.log.warn).mockClear();
    vi.mocked(probot.log.error).mockClear();
    vi.mocked(probot.log.info).mockClear();

    registerPullRequestHandler(probot, DEFAULT_CONFIG);
  });

  describe("approval", () => {
    it("approves a pull request opened by a human", async () => {
      await deliver({ number: 7 });

      expect(request).toHaveBeenCalledOnce();
      expect(request).toHaveBeenCalledWith(
        REVIEWS_ROUTE,
        expect.objectContaining({
          owner: "test-owner",
          repo: "test-repo",
          pull_number: 7,
          event: "APPROVE",
        }),
      );
    });

    it("states in the German review body that this is not a manual code review", async () => {
      await deliver();

      expect(request).toHaveBeenCalledOnce();

      const [, parameters] = request.mock.calls[0];

      expect(parameters.body).toContain("Automatische Pull-Request-Freigabe");
      expect(parameters.body).toContain(
        "Dieser Pull Request wurde automatisch durch den GitHub Issue Bot freigegeben.",
      );
      expect(parameters.body).toContain(
        "Es wurde keine inhaltliche Prüfung der Codeänderungen durchgeführt.",
      );
      expect(parameters.body).toContain(
        "Die automatische Freigabe ersetzt weder eine manuelle Code-Review noch die erforderlichen CI- und Sicherheitsprüfungen.",
      );
      expect(parameters.body).toContain(
        "Diese Freigabe wurde automatisch vom GitHub Issue Bot erstellt.",
      );
    });

    it("includes the correct pull request number in the review body", async () => {
      await deliver({ number: 123 });

      expect(request).toHaveBeenCalledOnce();

      const [, parameters] = request.mock.calls[0];

      expect(parameters.pull_number).toBe(123);
      expect(parameters.body).toContain("**Pull Request:** #123");
    });

    it("documents the conditions for automated approval", async () => {
      await deliver();

      expect(request).toHaveBeenCalledOnce();

      const [, parameters] = request.mock.calls[0];

      expect(parameters.body).toContain("Voraussetzungen für die automatische Freigabe");
      expect(parameters.body).toContain("- [x] Informationen zum Autor sind vorhanden");
      expect(parameters.body).toContain(
        "- [x] Der Pull Request wurde nicht durch einen Bot erstellt",
      );
      expect(parameters.body).toContain(
        "- [x] Der Pull Request befindet sich nicht im Entwurfsstatus",
      );
      expect(parameters.body).toContain(
        "- [x] Es liegt keine bereits erkannte automatische Freigabe vor",
      );
    });

    it("documents recommended checks without claiming they have been completed", async () => {
      await deliver();

      expect(request).toHaveBeenCalledOnce();

      const [, parameters] = request.mock.calls[0];

      expect(parameters.body).toContain("Empfohlene weitere Schritte");
      expect(parameters.body).toContain(
        "- [ ] Erfolgreichen Abschluss aller erforderlichen CI-Prüfungen sicherstellen",
      );
      expect(parameters.body).toContain(
        "- [ ] Inhaltliche Code-Review durch einen zuständigen Maintainer durchführen lassen",
      );
      expect(parameters.body).toContain(
        "- [ ] Relevante Tests und Sicherheitsanforderungen überprüfen",
      );
      expect(parameters.body).toContain(
        "- [ ] Repository-spezifische Merge- und Freigaberichtlinien beachten",
      );
    });

    it("hides a marker in the review body so it can recognise its own approval later", async () => {
      await deliver();

      const [, parameters] = request.mock.calls[0];
      expect(parameters.body).toContain("<!-- github-issue-bot:approval -->");
    });

    it("approves a draft once it is marked ready for review", async () => {
      // GitHub sends ready_for_review with draft === false at that point.
      await deliver({ draft: false }, "pull_request.ready_for_review");

      expect(request).toHaveBeenCalledOnce();
      expect(request).toHaveBeenCalledWith(
        REVIEWS_ROUTE,
        expect.objectContaining({ event: "APPROVE" }),
      );
    });
  });

  describe("pull requests that must not be approved", () => {
    it("ignores draft pull requests", async () => {
      await deliver({ draft: true });

      expect(request).not.toHaveBeenCalled();
    });

    it("ignores pull requests created by bots", async () => {
      await deliver({ user: { login: "dependabot[bot]", type: "Bot" } });

      expect(request).not.toHaveBeenCalled();
    });

    it("ignores pull requests without author information and logs a warning", async () => {
      await deliver({ user: null });

      expect(request).not.toHaveBeenCalled();
      expect(probot.log.warn).toHaveBeenCalledOnce();
    });
  });

  describe("approval configuration", () => {
    function configureApproval(config: Partial<ApprovalConfig>): void {
      registerPullRequestHandler(probot, {
        ...DEFAULT_CONFIG,
        ...config,
      });
    }

    describe("disabled automatic approvals", () => {
      it.each<PullRequestEvent>(["pull_request.opened", "pull_request.ready_for_review"])(
        "does not approve when disabled: %s",
        async (event) => {
          configureApproval({ autoApprove: false });

          await deliver({}, event);

          expect(request).not.toHaveBeenCalled();
          expect(paginate).not.toHaveBeenCalled();
          expect(probot.log.info).toHaveBeenCalledWith(
            expect.objectContaining({ pullRequestNumber: 7 }),
            "Automatic pull request approvals are disabled",
          );
        },
      );
    });

    describe("trusted author mode", () => {
      beforeEach(() => {
        configureApproval({ approveMode: "trusted" });
      });

      it.each(["OWNER", "MEMBER", "COLLABORATOR"])(
        "approves an author with association %s",
        async (authorAssociation) => {
          await deliver({ authorAssociation });

          expect(request).toHaveBeenCalledOnce();
          expect(request).toHaveBeenCalledWith(
            REVIEWS_ROUTE,
            expect.objectContaining({ event: "APPROVE" }),
          );
        },
      );

      it.each([
        "CONTRIBUTOR",
        "FIRST_TIME_CONTRIBUTOR",
        "FIRST_TIMER",
        "MANNEQUIN",
        "NONE",
        "UNKNOWN",
        undefined,
      ])("rejects an author with association %s", async (authorAssociation) => {
        await deliver({ authorAssociation });

        expect(request).not.toHaveBeenCalled();
        expect(paginate).not.toHaveBeenCalled();

        expect(probot.log.info).toHaveBeenCalledWith(
          expect.objectContaining({
            pullRequestNumber: 7,
            authorAssociation,
          }),
          "Ignoring pull request from an untrusted author",
        );
      });

      it("does not approve drafts from trusted authors", async () => {
        await deliver({
          draft: true,
          authorAssociation: "OWNER",
        });

        expect(request).not.toHaveBeenCalled();
        expect(paginate).not.toHaveBeenCalled();
      });

      it("does not approve bots with a trusted association", async () => {
        await deliver({
          authorAssociation: "MEMBER",
          user: { login: "example[bot]", type: "Bot" },
        });

        expect(request).not.toHaveBeenCalled();
        expect(paginate).not.toHaveBeenCalled();
      });

      it("documents the trusted author check in the review body", async () => {
        await deliver({ authorAssociation: "OWNER" });

        expect(request).toHaveBeenCalledOnce();

        const [, parameters] = request.mock.calls[0];

        expect(parameters.body).toContain("**Freigabemodus:** Vertrauenswürdige Autorengruppen");

        expect(parameters.body).toContain(
          "- [x] Die Repository-Zugehörigkeit des Autors ist zugelassen",
        );
      });
    });

    describe("all author mode", () => {
      it("continues to approve external human authors", async () => {
        await deliver({ authorAssociation: "NONE" });

        expect(request).toHaveBeenCalledOnce();
      });

      it("does not claim that author association was checked", async () => {
        await deliver();

        expect(request).toHaveBeenCalledOnce();

        const [, parameters] = request.mock.calls[0];

        expect(parameters.body).toContain("**Freigabemodus:** Alle zulässigen Autoren");

        expect(parameters.body).not.toContain(
          "- [x] Die Repository-Zugehörigkeit des Autors ist zugelassen",
        );
      });
    });
  });

  describe("error handling", () => {
    it.each([
      [500, "Internal Server Error"],
      [403, "Resource not accessible by integration"],
      [422, "Unprocessable Entity"],
    ])("logs and rethrows a %i so the delivery is marked as failed", async (status, message) => {
      const error = githubError(status, message);
      request.mockRejectedValue(error);

      await expect(deliver()).rejects.toBe(error);

      expect(probot.log.error).toHaveBeenCalledOnce();
      expect(probot.log.error).toHaveBeenCalledWith(
        expect.objectContaining({ pullRequestNumber: 7, status }),
        expect.any(String),
      );
    });

    it("rethrows a 422 when fetching existing reviews fails", async () => {
      const error = githubError(422, "Unprocessable Entity");
      paginate.mockRejectedValue(error);

      await expect(deliver()).rejects.toBe(error);

      expect(request).not.toHaveBeenCalled();
      expect(probot.log.error).toHaveBeenCalledOnce();
    });

    it("rethrows errors without a status, such as network failures", async () => {
      const error = new Error("socket hang up");
      request.mockRejectedValue(error);

      await expect(deliver()).rejects.toBe(error);

      expect(probot.log.error).toHaveBeenCalledOnce();
    });

    it("does not log success when the approval failed", async () => {
      request.mockRejectedValue(githubError(500, "Internal Server Error"));
      vi.mocked(probot.log.info).mockClear();

      await expect(deliver()).rejects.toThrow();

      expect(probot.log.info).not.toHaveBeenCalled();
    });
  });

  describe("duplicate webhook deliveries", () => {
    it("approves once when the same event is delivered twice in a row", async () => {
      const github = createFakeGitHub();

      await deliver({}, "pull_request.opened", github.octokit);
      await deliver({}, "pull_request.opened", github.octokit);

      expect(github.reviews).toHaveLength(1);
      expect(probot.log.info).toHaveBeenCalledWith(
        expect.objectContaining({ pullRequestNumber: 7 }),
        expect.stringContaining("duplicate"),
      );
    });

    it("approves once when two deliveries are processed at the same time", async () => {
      const github = createFakeGitHub();

      await Promise.all([
        deliver({}, "pull_request.opened", github.octokit),
        deliver({}, "pull_request.opened", github.octokit),
      ]);

      expect(github.reviews).toHaveLength(1);
    });

    it("approves once when opened and ready_for_review both arrive", async () => {
      const github = createFakeGitHub();

      await deliver({}, "pull_request.opened", github.octokit);
      await deliver({}, "pull_request.ready_for_review", github.octokit);

      expect(github.reviews).toHaveLength(1);
    });

    it("approves every pull request once", async () => {
      const github = createFakeGitHub();

      await deliver({ number: 1 }, "pull_request.opened", github.octokit);
      await deliver({ number: 2 }, "pull_request.opened", github.octokit);

      expect(github.reviews.map((review) => review.pull_number)).toEqual([1, 2]);
    });

    it("lets a redelivery succeed after the first attempt failed", async () => {
      const github = createFakeGitHub();
      github.request.mockRejectedValueOnce(
        Object.assign(new Error("Bad Gateway"), { status: 502 }),
      );

      await expect(deliver({}, "pull_request.opened", github.octokit)).rejects.toThrow(
        "Bad Gateway",
      );
      expect(github.reviews).toHaveLength(0);

      await deliver({}, "pull_request.opened", github.octokit);
      expect(github.reviews).toHaveLength(1);
    });

    it("ignores a review from a human that contains the marker", async () => {
      const github = createFakeGitHub();
      github.reviews.push({
        pull_number: 7,
        user: { type: "User" },
        state: "APPROVED",
        body: "<!-- github-issue-bot:approval -->",
      });

      await deliver({}, "pull_request.opened", github.octokit);

      expect(github.reviews).toHaveLength(2);
    });

    it("approves again if an earlier approval by the bot was dismissed", async () => {
      // Deliberate: a dismissed approval no longer counts, so it is not "already approved".
      const github = createFakeGitHub();
      github.reviews.push({
        pull_number: 7,
        user: { type: "Bot" },
        state: "DISMISSED",
        body: "<!-- github-issue-bot:approval -->",
      });

      await deliver({}, "pull_request.opened", github.octokit);

      expect(github.reviews).toHaveLength(2);
    });
  });
});
