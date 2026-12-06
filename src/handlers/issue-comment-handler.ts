import type { Probot } from "probot";
import { MARKERS, postCommentOnce } from "../utils/idempotency.js";

export function registerIssueCommentHandler(probot: Probot): void {
  probot.on("issue_comment.created", async (context) => {
    const comment = context.payload.comment;
    const issue = context.payload.issue;

    // Ignore comments without a user or comment body.
    if (!comment.user || !comment.body) {
      return;
    }

    // Ignore comments created by bots.
    if (comment.user.type === "Bot") {
      return;
    }

    // Ignore pull request comments.
    if (issue.pull_request) {
      return;
    }

    const command = comment.body.trim().split(/\s+/)[0].toLowerCase();

    let response: string;

    switch (command) {
      case "/help":
        response = [
          "## 🤖 Hilfe – GitHub Issue Bot",
          "",
          `Hallo @${comment.user.login},`,
          "",
          "ich unterstütze dich bei der Interaktion mit diesem Issue.",
          "",
          "### Verfügbare Befehle",
          "",
          "| Befehl | Beschreibung |",
          "| --- | --- |",
          "| `/help` | Zeigt diese Hilfe an |",
          "| `/ack` | Bestätigt den Eingang deines Kommentars |",
          "| `/status` | Zeigt aktuelle Informationen zu diesem Issue an |",
          "",
          "### Verwendung",
          "",
          "Schreibe den gewünschten Befehl einfach als Kommentar in dieses Issue.",
          "",
          "Die Groß- und Kleinschreibung spielt dabei keine Rolle.",
          "",
          "---",
          "*Diese Nachricht wurde automatisch vom GitHub Issue Bot erstellt.*",
        ].join("\n");
        break;

      case "/ack":
        response = [
          "## ✅ Kommentar bestätigt",
          "",
          `Hallo @${comment.user.login},`,
          "",
          "dein Kommentar wurde erfolgreich empfangen und bestätigt.",
          "",
          `**Zugehöriges Issue:** #${issue.number}`,
          "",
          "Mit `/status` kannst du die aktuellen Informationen zu diesem Issue abrufen.",
          "",
          "---",
          "*Diese Bestätigung erfolgt automatisch und stellt keine inhaltliche Prüfung dar.*",
        ].join("\n");
        break;

      case "/status": {
        const state = issue.state === "open" ? "🟢 Offen" : "🔴 Geschlossen";

        const assignees =
          issue.assignees
            ?.filter((assignee) => assignee !== null)
            .map((assignee) => `@${assignee.login}`)
            .join(", ") || "Nicht zugewiesen";

        const labels =
          issue.labels?.map((label) => label.name).join(", ") || "Keine Labels vorhanden";

        response = [
          "## 📊 Aktueller Issue-Status",
          "",
          `Hallo @${comment.user.login},`,
          "",
          "hier findest du eine Übersicht der verfügbaren Informationen zu diesem Issue.",
          "",
          `### Issue #${issue.number}`,
          "",
          `**Titel:** ${issue.title}`,
          "",
          `**Status:** ${state}`,
          "",
          `**Erstellt von:** ${issue.user?.login ?? "Unbekannt"}`,
          "",
          `**Erstellt am:** ${issue.created_at}`,
          "",
          `**Zuletzt aktualisiert:** ${issue.updated_at ?? "Unbekannt"}`,
          "",
          `**Zugewiesen an:** ${assignees}`,
          "",
          `**Labels:** ${labels}`,
          "",
          "Mit `/help` kannst du weitere verfügbare Bot-Befehle anzeigen.",
          "",
          "---",
          "*Die Informationen entsprechen dem Stand zum Zeitpunkt des empfangenen GitHub-Events.*",
        ].join("\n");
        break;
      }

      default:
        return;
    }

    // The marker contains the id of the command comment. A redelivery of the
    // same comment is answered once; a second /help comment gets its own answer.
    const result = await postCommentOnce(
      context.octokit,
      { ...context.repo(), issue_number: issue.number },
      MARKERS.commentReply(comment.id),
      response,
    );

    const logContext = {
      issueNumber: issue.number,
      commentId: comment.id,
      command,
      repository: context.payload.repository.full_name,
    };

    if (result === "duplicate") {
      probot.log.info(logContext, "Skipping duplicate delivery, command already answered");
      return;
    }

    probot.log.info(logContext, "Processed issue comment command");
  });
}
