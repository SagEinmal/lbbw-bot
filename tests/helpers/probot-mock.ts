import { vi } from "vitest";
import type { Probot } from "probot";

type EventHandler = (context: never) => Promise<void>;

export function createProbotMock() {
  const handlers = new Map<string, EventHandler>();

  const probot = {
    on: (event: string, handler: EventHandler) => {
      handlers.set(event, handler);
    },
    log: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
  } as unknown as Probot;

  function getHandler(event: string): EventHandler {
    const handler = handlers.get(event);

    if (!handler) {
      throw new Error(`No handler registered for event: ${event}`);
    }

    return handler;
  }

  return { probot, getHandler };
}
