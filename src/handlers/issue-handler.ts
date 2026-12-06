import type { Probot } from "probot";
import { MARKERS, postCommentOnce } from "../utils/idempotency.js";

export function registerIssueHandler(probot: Probot): void {
  probot.on("issues.opened", async (context) => {
    const issue = context.payload.issue;

    // Ignore pull requests (GitHub also emits issues events for PRs).
    if (issue.pull_request) {
      return;
    }

    const greeting = issue.user ? `Hallo @${issue.user.login},` : "Hallo,";

    const message = [
      "## 👋 Vielen Dank für dein Issue!",
      "",
      greeting,
      "",
      "vielen Dank, dass du dieses Issue erstellt hast. Dein Anliegen wurde erfolgreich erfasst.",
      "",
      "### 📋 Informationen zur Bearbeitung",
      "",
      "Damit dein Anliegen möglichst effizient bearbeitet werden kann, stelle bitte sicher, dass folgende Informationen enthalten sind:",
      "",
      "- Eine verständliche Beschreibung des Problems oder Verbesserungsvorschlags",
      "- Schritte zur Reproduktion des Problems, sofern relevant",
      "- Das erwartete und tatsächliche Verhalten",
      "- Relevante Logs, Screenshots oder Fehlermeldungen",
      "- Informationen zur verwendeten Umgebung oder Softwareversion, sofern relevant",
      "",
      "Bitte achte darauf, keine vertraulichen Informationen oder Zugangsdaten zu veröffentlichen.",
      "",
      "### 🤖 Verfügbare Bot-Befehle",
      "",
      "| Befehl | Beschreibung |",
      "| --- | --- |",
      "| `/help` | Zeigt alle verfügbaren Befehle an |",
      "| `/ack` | Bestätigt den Eingang deines Kommentars |",
      "| `/status` | Zeigt aktuelle Informationen zu diesem Issue an |",
      "",
      "Schreibe den gewünschten Befehl einfach als Kommentar in dieses Issue.",
      "",
      "### 🔎 Wie geht es weiter?",
      "",
      "Der Bot hat den Eingang deines Issues bestätigt. Die weitere Prüfung und Bearbeitung erfolgt durch die zuständigen Maintainer.",
      "",
      "---",
      "*Diese Nachricht wurde automatisch vom GitHub Issue Bot erstellt.*",
    ].join("\n");

    const result = await postCommentOnce(
      context.octokit,
      { ...context.repo(), issue_number: issue.number },
      MARKERS.issueWelcome,
      message,
    );

    const logContext = {
      issueNumber: issue.number,
      repository: context.payload.repository.full_name,
    };

    if (result === "duplicate") {
      probot.log.info(logContext, "Skipping duplicate delivery, issue already acknowledged");
      return;
    }

    probot.log.info(logContext, "Posted automatic issue acknowledgment");
  });
}
