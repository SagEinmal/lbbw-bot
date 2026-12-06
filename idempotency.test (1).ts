import { vi } from "vitest";

const COMMENTS_ROUTE = "GET /repos/{owner}/{repo}/issues/{issue_number}/comments";
const CREATE_COMMENT_ROUTE = "POST /repos/{owner}/{repo}/issues/{issue_number}/comments";
const REVIEWS_ROUTE = "GET /repos/{owner}/{repo}/pulls/{pull_number}/reviews";
const CREATE_REVIEW_ROUTE = "POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews";

export interface StoredComment {
  issue_number: number;
  user: { type: string };
  body: string;
}

export interface StoredReview {
  pull_number: number;
  user: { type: string };
  state: string;
  body: string;
}

type Params = { issue_number?: number; pull_number?: number; body?: string };

/**
 * A tiny in-memory GitHub. Instead of asserting "request was called twice",
 * duplicate-delivery tests can ask the question that matters: how many
 * comments / reviews exist after the same event was delivered twice?
 *
 * Any route it does not know throws, so a handler that starts calling
 * something new fails loudly instead of silently getting `undefined`.
 */
export function createFakeGitHub() {
  const comments: StoredComment[] = [];
  const reviews: StoredReview[] = [];

  // Real calls take time. Waiting one macrotask makes concurrent deliveries
  // genuinely interleave instead of finishing one after the other.
  const networkDelay = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

  const paginate = vi.fn(async (route: string, params: Params) => {
    await networkDelay();

    switch (route) {
      case COMMENTS_ROUTE:
        return comments.filter((comment) => comment.issue_number === params.issue_number);
      case REVIEWS_ROUTE:
        return reviews.filter((review) => review.pull_number === params.pull_number);
      default:
        throw new Error(`Unexpected paginate route: ${route}`);
    }
  });

  const request = vi.fn(async (route: string, params: Params) => {
    await networkDelay();

    switch (route) {
      case CREATE_COMMENT_ROUTE:
        // Everything the bot posts comes from a Bot account.
        comments.push({
          issue_number: params.issue_number as number,
          user: { type: "Bot" },
          body: params.body as string,
        });
        return { data: {} };
      case CREATE_REVIEW_ROUTE:
        reviews.push({
          pull_number: params.pull_number as number,
          user: { type: "Bot" },
          state: "APPROVED",
          body: params.body as string,
        });
        return { data: {} };
      default:
        throw new Error(`Unexpected request route: ${route}`);
    }
  });

  return { octokit: { request, paginate }, request, paginate, comments, reviews };
}
