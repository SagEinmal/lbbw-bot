# GitHub Issue Bot

Deutsch | [English](README.en.md)

Eine ereignisgesteuerte GitHub App mit TypeScript und Probot für die Automatisierung von Issues und Pull Requests. Das Projekt demonstriert wartbare Softwareentwicklung, Containerisierung und automatisierte Continuous Delivery.

## Funktionen

- Automatische Begrüßung und Hilfestellung bei neuen Issues.
- Befehle `/help`, `/ack` und `/status` am Anfang eines Issue-Kommentars (Groß-/Kleinschreibung irrelevant).
- Konfigurierbare automatische Freigabe menschlicher, nicht als Draft markierter Pull Requests.
- Duplikaterkennung, strukturierte Logs, Non-root-Container, Healthcheck und Graceful Shutdown.

Alle Bot-Nachrichten sind auf Deutsch; interne Logs auf Englisch.

## Quick Start (Windows / PowerShell)

Voraussetzungen: Git, Docker und eine installierte GitHub App mit Private Key und Webhook Secret. Die [Einrichtung](docs/SETUP.md) erklärt Berechtigungen, Events und lokale Webhook-Weiterleitung über Smee.

```powershell
git clone https://github.com/SagEinmal/lbbw-bot.git
cd lbbw-bot
Copy-Item .env.example .env
```

In `.env` die eigenen Werte für `APP_ID`, `WEBHOOK_SECRET`, `PRIVATE_KEY_PATH` und bei lokalen Smee-Tests `WEBHOOK_PROXY_URL` eintragen. Zugangsdaten niemals committen.

```powershell
docker pull ghcr.io/sageinmal/lbbw-bot:latest
docker run -d --name github-issue-bot -p 127.0.0.1:3000:3000 --env-file .env -e PRIVATE_KEY_PATH=/run/secrets/private-key.pem -v "C:/path/to/private-key.pem:/run/secrets/private-key.pem:ro" ghcr.io/sageinmal/lbbw-bot:latest
```

Den Host-Pfad im Mount ersetzen. Der containerinterne Schlüsselpfad bleibt unverändert. Alternativ lässt sich das Image lokal bauen; siehe [Setup](docs/SETUP.md).

```powershell
Invoke-RestMethod http://localhost:3000/ping
docker logs -f github-issue-bot
```

Erwartet: `PONG`. Im Test-Repository ein Issue erstellen, die drei Befehle ausprobieren und einen neuen Pull Request entsprechend dem gewählten Freigabemodus prüfen.

## Approval-Konfiguration

| AUTO_APPROVE | APPROVE_MODE         | Verhalten                                                       |
| ------------ | -------------------- | --------------------------------------------------------------- |
| `true`       | `all`                | Alle zulässigen menschlichen Autoren (Standard für die Aufgabe) |
| `true`       | `trusted`            | Nur `OWNER`, `MEMBER`, `COLLABORATOR`                           |
| `false`      | `all` oder `trusted` | Keine automatischen Freigaben; Issue-Funktionen bleiben aktiv   |

Ungültige Werte verhindern den Start. Für produktive Umgebungen wird `AUTO_APPROVE=false` empfohlen. Automatische Freigaben sind keine Code-Reviews und dürfen verpflichtende menschliche Reviews nicht ersetzen. Der Trusted-Modus prüft die Autorenzugehörigkeit, nicht die Qualität des Codes.

## Entwicklung und Qualität

Mit Node.js 24 und npm:

```powershell
npm ci --include=dev
npm run dev
```

In einem separaten Terminal:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

GitHub Actions prüft den Code, baut das Image einmal, führt Smoke Tests und einen Trivy-Scan durch und veröffentlicht das validierte Image bei Push auf `main` oder Versionstags. Details und Grenzen der Scan-Policy stehen unter [Operations](docs/OPERATIONS.md).

## Dokumentation

- [Setup](docs/SETUP.md): GitHub App, Konfiguration, Docker und lokale Entwicklung.
- [Architecture](docs/ARCHITECTURE.md): Event-Verarbeitung, Komponenten und Idempotenz.
- [Operations](docs/OPERATIONS.md): Betrieb, CI/CD, Sicherheit und Fehlerbehandlung.
- [Design decisions](docs/DESIGN_DECISIONS.md): Annahmen, Abwägungen und Grenzen.

Windows ist die primäre lokale Testumgebung. Die Anwendung läuft in einem Linux-Container und die CI unter Ubuntu. Weitere Host-Plattformen sind möglich, wurden aber nicht ausdrücklich validiert. Der Betrieb ist auf eine Bot-Instanz ausgelegt.

Das ist ein Test commit für den PR Merge.
