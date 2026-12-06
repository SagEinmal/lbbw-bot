import type { Context } from "probot";

type Octokit = Context["octokit"];

/**
 * HTML comments that are hidden in rendered GitHub Markdown.
 * The markers help identify previously posted comments and reviews
 * without requiring a separate database.
 */
export const MARKERS = {
  issueWelcome: "<!-- github-issue-bot:issue-welcome -->",
  approval: "<!-- github-issue-bot:approval -->",
  // One marker per command comment to prevent duplicate replies.
  commentReply: (commentId: number): string => `<!-- github-issue-bot:reply:${commentId} -->`,
} as const;

export type OnceResult = "done" | "duplicate";

export interface IssueTarget {
  owner: string;
  repo: string;
  issue_number: number;
}

/** Anything GitHub lets a user or bot write: a comment or a review. */
interface Authored {
  user?: { type: string } | null;
  body?: string | null;
}

/**
 * True if the item was written by a bot account AND contains the marker.
 * This prevents human-authored comments from suppressing bot responses.
 *
 * Limitation: the check does not distinguish between individual bot accounts.
 */
export function hasBotMarker(item: Authored, marker: string): boolean {
  return item.user?.type === "Bot" && (item.body ?? "").includes(marker);
}

// Tasks that are running right now, by key. See runOnce.
const inFlight = new Map<string, Promise<OnceResult>>();

/**
 * Protects against two deliveries of the same event being processed at the
 * same time. Checking GitHub first ("did I already answer?") is not enough
 * then, because both checks would happen before either answer exists.
 *
 * If a task with the same key is already running, the caller waits for it and
 * gets "duplicate". If that task fails, the waiting caller fails too, so its
 * delivery is marked as failed and can be redelivered.
 *
 * Scope: one process. Multiple bot instances require distributed locking
 * to prevent concurrent duplicates. Existing markers help detect later
 * redeliveries as long as the original comments or reviews remain available.
 */
export async function runOnce(key: string, task: () => Promise<OnceResult>): Promise<OnceResult> {
  const running = inFlight.get(key);
  if (running) {
    await running;
    return "duplicate";
  }

  const current = task().finally(() => inFlight.delete(key));
  inFlight.set(key, current);
  return current;
}

/** Posts a comment unless the bot has already posted one with this marker. */
export async function postCommentOnce(
  octokit: Octokit,
  target: IssueTarget,
  marker: string,
  body: string,
): Promise<OnceResult> {
  const key = `comment:${target.owner}/${target.repo}#${target.issue_number}:${marker}`;

  return runOnce(key, async () => {
    const comments = await octokit.paginate(
      "GET /repos/{owner}/{repo}/issues/{issue_number}/comments",
      {
        ...target,
        per_page: 100,
      },
    );

    if (comments.some((comment) => hasBotMarker(comment, marker))) {
      return "duplicate";
    }

    await octokit.request("POST /repos/{owner}/{repo}/issues/{issue_number}/comments", {
      ...target,
      body: `${body}\n\n${marker}`,
    });
    return "done";
  });
}
