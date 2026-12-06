import { describe, expect, it } from "vitest";
import {
  buildAckMessage,
  buildApprovalMessage,
  buildHelpMessage,
  buildIssueWelcomeMessage,
  buildStatusMessage,
} from "../src/messages.js";

const BASE_ISSUE = {
  number: 42,
  title: "Example issue",
  state: "open",
  user: { login: "issue-author" },
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-02T12:00:00Z",
  assignees: [{ login: "maintainer" }],
  labels: [{ name: "bug" }],
};

describe("buildIssueWelcomeMessage", () => {
  it("includes the issue author's login", () => {
    const message = buildIssueWelcomeMessage("alice");

    expect(message).toContain("Hallo @alice,");
    expect(message).toContain("Vielen Dank für dein Issue!");
  });

  it("uses a generic greeting when the author is missing", () => {
    const message = buildIssueWelcomeMessage();

    expect(message).toContain("Hallo,");
    expect(message).not.toContain("@undefined");
  });

  it("lists all supported commands", () => {
    const message = buildIssueWelcomeMessage("alice");

    expect(message).toContain("`/help`");
    expect(message).toContain("`/ack`");
    expect(message).toContain("`/status`");
  });

  it("warns against publishing confidential information", () => {
    const message = buildIssueWelcomeMessage("alice");

    expect(message).toContain("keine vertraulichen Informationen oder Zugangsdaten");
  });

  it("identifies the message as automated", () => {
    expect(buildIssueWelcomeMessage("alice")).toContain(
      "Diese Nachricht wurde automatisch vom GitHub Issue Bot erstellt.",
    );
  });
});

describe("buildHelpMessage", () => {
  it("includes the comment author's login", () => {
    expect(buildHelpMessage("alice")).toContain("Hallo @alice,");
  });

  it("documents all supported commands", () => {
    const message = buildHelpMessage("alice");

    expect(message).toContain("`/help`");
    expect(message).toContain("`/ack`");
    expect(message).toContain("`/status`");
  });

  it("explains case-insensitive command usage", () => {
    expect(buildHelpMessage("alice")).toContain(
      "Die Groß- und Kleinschreibung spielt dabei keine Rolle.",
    );
  });
});

describe("buildAckMessage", () => {
  it("includes the comment author's login", () => {
    expect(buildAckMessage("alice", 42)).toContain("Hallo @alice,");
  });

  it("includes the associated issue number", () => {
    expect(buildAckMessage("alice", 42)).toContain("**Zugehöriges Issue:** #42");
  });

  it("clarifies that acknowledgment is not a content review", () => {
    expect(buildAckMessage("alice", 42)).toContain("stellt keine inhaltliche Prüfung dar");
  });
});

describe("buildStatusMessage", () => {
  it("includes the issue number, title and author", () => {
    const message = buildStatusMessage("alice", BASE_ISSUE);

    expect(message).toContain("Hallo @alice,");
    expect(message).toContain("### Issue #42");
    expect(message).toContain("**Titel:** Example issue");
    expect(message).toContain("**Erstellt von:** issue-author");
  });

  it("displays an open issue correctly", () => {
    expect(buildStatusMessage("alice", BASE_ISSUE)).toContain("**Status:** 🟢 Offen");
  });

  it("displays a closed issue correctly", () => {
    const message = buildStatusMessage("alice", {
      ...BASE_ISSUE,
      state: "closed",
    });

    expect(message).toContain("**Status:** 🔴 Geschlossen");
  });

  it("includes creation and update timestamps", () => {
    const message = buildStatusMessage("alice", BASE_ISSUE);

    expect(message).toContain("**Erstellt am:** 2026-12-01T10:00:00Z");
    expect(message).toContain("**Zuletzt aktualisiert:** 2026-12-02T12:00:00Z");
  });

  it("formats multiple assignees", () => {
    const message = buildStatusMessage("alice", {
      ...BASE_ISSUE,
      assignees: [{ login: "bob" }, { login: "charlie" }],
    });

    expect(message).toContain("**Zugewiesen an:** @bob, @charlie");
  });

  it("ignores null assignees", () => {
    const message = buildStatusMessage("alice", {
      ...BASE_ISSUE,
      assignees: [null, { login: "bob" }, null],
    });

    expect(message).toContain("**Zugewiesen an:** @bob");
    expect(message).not.toContain("@null");
  });

  it("handles an empty assignee list", () => {
    const message = buildStatusMessage("alice", {
      ...BASE_ISSUE,
      assignees: [],
    });

    expect(message).toContain("**Zugewiesen an:** Nicht zugewiesen");
  });

  it("formats multiple labels", () => {
    const message = buildStatusMessage("alice", {
      ...BASE_ISSUE,
      labels: [{ name: "bug" }, { name: "priority" }],
    });

    expect(message).toContain("**Labels:** bug, priority");
  });

  it("handles an empty label list", () => {
    const message = buildStatusMessage("alice", {
      ...BASE_ISSUE,
      labels: [],
    });

    expect(message).toContain("**Labels:** Keine Labels vorhanden");
  });

  it("handles missing optional issue information", () => {
    const message = buildStatusMessage("alice", {
      number: 42,
      title: "Example issue",
      state: "open",
      created_at: "2026-12-01T10:00:00Z",
    });

    expect(message).toContain("**Erstellt von:** Unbekannt");
    expect(message).toContain("**Zuletzt aktualisiert:** Unbekannt");
    expect(message).toContain("**Zugewiesen an:** Nicht zugewiesen");
    expect(message).toContain("**Labels:** Keine Labels vorhanden");
    expect(message).not.toContain("undefined");
  });

  it("clarifies that the status reflects the received event", () => {
    expect(buildStatusMessage("alice", BASE_ISSUE)).toContain(
      "Stand zum Zeitpunkt des empfangenen GitHub-Events",
    );
  });
});

describe("buildApprovalMessage", () => {
  it("includes the pull request number", () => {
    expect(buildApprovalMessage(42, "all")).toContain("**Pull Request:** #42");
  });

  it("displays the all approval mode", () => {
    expect(buildApprovalMessage(42, "all")).toContain("**Freigabemodus:** Alle zulässigen Autoren");
  });

  it("displays the trusted approval mode", () => {
    expect(buildApprovalMessage(42, "trusted")).toContain(
      "**Freigabemodus:** Vertrauenswürdige Autorengruppen",
    );
  });

  it("includes the trusted association criterion in trusted mode", () => {
    expect(buildApprovalMessage(42, "trusted")).toContain(
      "- [x] Die Repository-Zugehörigkeit des Autors ist zugelassen",
    );
  });

  it("omits the trusted association criterion in all mode", () => {
    expect(buildApprovalMessage(42, "all")).not.toContain(
      "Die Repository-Zugehörigkeit des Autors ist zugelassen",
    );
  });

  it("includes the common approval criteria", () => {
    const message = buildApprovalMessage(42, "all");

    expect(message).toContain("- [x] Automatische Freigaben sind aktiviert");
    expect(message).toContain("- [x] Informationen zum Autor sind vorhanden");
    expect(message).toContain("- [x] Der Pull Request wurde nicht durch einen Bot erstellt");
    expect(message).toContain("- [x] Der Pull Request befindet sich nicht im Entwurfsstatus");
    expect(message).toContain("- [x] Es liegt keine bereits erkannte automatische Freigabe vor");
  });

  it("clarifies that no manual code review was performed", () => {
    const message = buildApprovalMessage(42, "all");

    expect(message).toContain(
      "Es wurde keine inhaltliche Prüfung der Codeänderungen durchgeführt.",
    );
    expect(message).toContain("ersetzt weder eine manuelle Code-Review");
  });

  it("does not include technical idempotency markers", () => {
    expect(buildApprovalMessage(42, "all")).not.toContain("<!--");
    expect(buildApprovalMessage(42, "trusted")).not.toContain("<!--");
  });
});
