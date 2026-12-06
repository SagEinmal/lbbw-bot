/**
 * Returns the HTTP status of an error thrown by Octokit (a RequestError has a
 * numeric `status`), or undefined for anything else.
 *
 * Octokit's error class is not imported on purpose: a structural check keeps
 * this helper independent of library internals and trivial to test.
 */
export function getErrorStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    const { status } = error;
    return typeof status === "number" ? status : undefined;
  }

  return undefined;
}
