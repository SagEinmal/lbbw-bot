import { describe, expect, it, vi } from "vitest";
import { hasBotMarker, MARKERS, runOnce } from "../../src/utils/idempotency.js";

describe("hasBotMarker", () => {
  const marker = MARKERS.issueWelcome;

  it("finds the marker in a bot-authored comment", () => {
    expect(hasBotMarker({ user: { type: "Bot" }, body: `Hello\n\n${marker}` }, marker)).toBe(true);
  });

  it("ignores the marker when a human wrote it", () => {
    expect(hasBotMarker({ user: { type: "User" }, body: marker }, marker)).toBe(false);
  });

  it("ignores bot comments without the marker", () => {
    expect(hasBotMarker({ user: { type: "Bot" }, body: "Hello" }, marker)).toBe(false);
  });

  it("handles missing user and body", () => {
    expect(hasBotMarker({ user: null, body: marker }, marker)).toBe(false);
    expect(hasBotMarker({ user: { type: "Bot" }, body: null }, marker)).toBe(false);
  });

  it("gives every command comment its own marker", () => {
    expect(MARKERS.commentReply(1)).not.toBe(MARKERS.commentReply(2));
  });
});

describe("runOnce", () => {
  const slowTask = () =>
    vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "done" as const;
    });

  it("runs the task once for concurrent calls with the same key", async () => {
    const task = slowTask();

    const results = await Promise.all([runOnce("same-key", task), runOnce("same-key", task)]);

    expect(task).toHaveBeenCalledOnce();
    expect(results).toEqual(["done", "duplicate"]);
  });

  it("runs tasks with different keys independently", async () => {
    const task = slowTask();

    const results = await Promise.all([runOnce("key-a", task), runOnce("key-b", task)]);

    expect(task).toHaveBeenCalledTimes(2);
    expect(results).toEqual(["done", "done"]);
  });

  it("releases the key when the task has finished", async () => {
    const task = slowTask();

    await runOnce("sequential", task);
    await runOnce("sequential", task);

    expect(task).toHaveBeenCalledTimes(2);
  });

  it("fails the waiting call too when the task fails, and releases the key", async () => {
    const error = new Error("boom");
    const failing = async () => {
      await Promise.resolve();
      throw error;
    };

    const results = await Promise.allSettled([
      runOnce("failing", failing),
      runOnce("failing", failing),
    ]);

    expect(results.map((result) => result.status)).toEqual(["rejected", "rejected"]);
    // The key is free again, so a redelivery can succeed.
    await expect(runOnce("failing", async () => "done")).resolves.toBe("done");
  });
});
