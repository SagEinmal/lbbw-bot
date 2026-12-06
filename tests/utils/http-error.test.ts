import { describe, expect, it } from "vitest";
import { getErrorStatus } from "../../src/utils/http-error.js";

describe("getErrorStatus", () => {
  it("returns the status of an Octokit-style error", () => {
    const error = Object.assign(new Error("Unprocessable Entity"), { status: 422 });

    expect(getErrorStatus(error)).toBe(422);
  });

  it("returns undefined for an error without status", () => {
    expect(getErrorStatus(new Error("network down"))).toBeUndefined();
  });

  it("returns undefined when status is not a number", () => {
    expect(getErrorStatus({ status: "422" })).toBeUndefined();
  });

  it.each([null, undefined, "boom", 42])("returns undefined for %j", (value) => {
    expect(getErrorStatus(value)).toBeUndefined();
  });
});
