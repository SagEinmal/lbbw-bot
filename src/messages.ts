import type { ApproveMode } from "./config.js";

interface IssueStatusData {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly user?: { readonly login: string } | null;
  readonly created_at: string;
  readonly updated_at?: string | null;
  readonly assignees?: readonly ({ readonly login: string } | null)[] | null;
  readonly labels?: readonly { readonly name: string }[] | null;
}

const AUTOMATED_MESSAGE_FOOTER =
  "*Diese Nachricht wurde automatisch vom GitHub Issue Bot erstellt.*";

export function buildIssueWelcomeMessage(login?: string): string {
  const greeting = login ? `Hallo @${login},` : "Hallo,";

  return [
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
    AUTOMATED_MESSAGE_FOOTER,
  ].join("\n");
}

export function buildHelpMessage(login: string): string {
  return [
    "## 🤖 Hilfe – GitHub Issue Bot",
    "",
    `Hallo @${login},`,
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
    AUTOMATED_MESSAGE_FOOTER,
  ].join("\n");
}

export function buildAckMessage(login: string, issueNumber: number): string {
  return [
    "## ✅ Kommentar bestätigt",
    "",
    `Hallo @${login},`,
    "",
    "dein Kommentar wurde erfolgreich empfangen und bestätigt.",
    "",
    `**Zugehöriges Issue:** #${issueNumber}`,
    "",
    "Mit `/status` kannst du die aktuellen Informationen zu diesem Issue abrufen.",
    "",
    "---",
    "*Diese Bestätigung erfolgt automatisch und stellt keine inhaltliche Prüfung dar.*",
  ].join("\n");
}

export function buildStatusMessage(login: string, issue: IssueStatusData): string {
  const state = issue.state === "open" ? "🟢 Offen" : "🔴 Geschlossen";

  const assignees =
    issue.assignees
      ?.filter((assignee) => assignee !== null)
      .map((assignee) => `@${assignee.login}`)
      .join(", ") || "Nicht zugewiesen";

  const labels = issue.labels?.map((label) => label.name).join(", ") || "Keine Labels vorhanden";

  return [
    "## 📊 Aktueller Issue-Status",
    "",
    `Hallo @${login},`,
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
}

export function buildApprovalMessage(pullRequestNumber: number, approveMode: ApproveMode): string {
  return [
    "## ✅ Automatische Pull-Request-Freigabe",
    "",
    "Dieser Pull Request wurde automatisch durch den GitHub Issue Bot freigegeben.",
    "",
    `**Pull Request:** #${pullRequestNumber}`,
    "",
    `**Freigabemodus:** ${approveMode === "trusted" ? "Vertrauenswürdige Autorengruppen" : "Alle zulässigen Autoren"}`,
    "",
    "### 📋 Voraussetzungen für die automatische Freigabe",
    "",
    "- [x] Automatische Freigaben sind aktiviert",
    "- [x] Informationen zum Autor sind vorhanden",
    "- [x] Der Pull Request wurde nicht durch einen Bot erstellt",
    "- [x] Der Pull Request befindet sich nicht im Entwurfsstatus",
    ...(approveMode === "trusted"
      ? ["- [x] Die Repository-Zugehörigkeit des Autors ist zugelassen"]
      : []),
    "- [x] Es liegt keine bereits erkannte automatische Freigabe vor",
    "",
    "### 🔎 Empfohlene weitere Schritte",
    "",
    "- [ ] Erfolgreichen Abschluss aller erforderlichen CI-Prüfungen sicherstellen",
    "- [ ] Inhaltliche Code-Review durch einen zuständigen Maintainer durchführen lassen",
    "- [ ] Relevante Tests und Sicherheitsanforderungen überprüfen",
    "- [ ] Repository-spezifische Merge- und Freigaberichtlinien beachten",
    "",
    "### ⚠️ Wichtiger Hinweis",
    "",
    "Diese Freigabe basiert ausschließlich auf den implementierten Automatisierungsregeln.",
    "",
    "**Es wurde keine inhaltliche Prüfung der Codeänderungen durchgeführt.**",
    "",
    "Die automatische Freigabe ersetzt weder eine manuelle Code-Review noch die erforderlichen CI- und Sicherheitsprüfungen.",
    "",
    "---",
    "*Diese Freigabe wurde automatisch vom GitHub Issue Bot erstellt.*",
  ].join("\n");
}
