# GitHub Issue Bot

Deutsch | [English](README.en.md)

Eine GitHub App auf Basis von TypeScript und Probot, die Issue-Bestätigungen, Befehle in Issue-Kommentaren und Pull-Request-Freigaben automatisiert.

Das Projekt demonstriert Entwicklung, Tests, Containerisierung und automatisierte Bereitstellung einer ereignisgesteuerten GitHub-Integration. Im Mittelpunkt stehen Wartbarkeit, Zuverlässigkeit, Sicherheit und reproduzierbare Builds.

## Kurzanleitung

### 1. GitHub vorbereiten

Eine GitHub App erstellen und in einem Test-Repository installieren. Webhook Secret und privaten Schlüssel konfigurieren. Die Berechtigungen Issues und Pull requests auf Read and write sowie Metadata auf Read-only setzen. Die Events Issues, Issue comment und Pull request abonnieren. Für lokale Tests einen [Smee](https://smee.io)-Kanal als Webhook URL verwenden. Details unter [GitHub App einrichten](#github-app-einrichten).

### 2. Konfiguration

```powershell
git clone https://github.com/SagEinmal/lbbw-bot.git
cd lbbw-bot
Copy-Item .env.example .env
```

In `.env` die folgenden Werte setzen:

```dotenv
APP_ID=your-app-id
WEBHOOK_SECRET=your-webhook-secret
PRIVATE_KEY_PATH=./private-key.pem
WEBHOOK_PROXY_URL=https://smee.io/your-channel
```

Zugangsdaten niemals committen. Bei einem direkt erreichbaren Webhook-Endpunkt ist die Proxy-URL optional.

### 3. Mit Docker starten

```powershell
docker pull ghcr.io/sageinmal/lbbw-bot:latest
docker run -d `
  --name github-issue-bot `
  -p 3000:3000 `
  --env-file .env `
  -e PRIVATE_KEY_PATH=/run/secrets/private-key.pem `
  -v "C:/path/to/private-key.pem:/run/secrets/private-key.pem:ro" `
  ghcr.io/sageinmal/lbbw-bot:latest
```

Den Schlüsselpfad ersetzen. Bei einem privaten Package zunächst bei GHCR anmelden.

### 4. Funktion prüfen

```powershell
Invoke-RestMethod http://localhost:3000/ping
docker logs -f github-issue-bot
```

Erwartet wird `PONG`. Im Test-Repository ein Issue erstellen, `/help`, `/ack` und `/status` ausprobieren und als menschlicher Benutzer einen Nicht-Draft-Pull-Request öffnen. Die Antworten und automatische Freigabe prüfen. Automatische Freigaben ersetzen kein menschliches Code-Review.

### 5. Entwickeln und prüfen

Mit installiertem Node.js 24 und npm:

```bash
npm ci --include=dev
npm run dev
```

In einem separaten Terminal:

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

73 Unit Tests. Die CI baut das Image einmal, testet und scannt es und veröffentlicht das validierte Image bei geeigneten Events. Trivy blockiert kritische Schwachstellen mit verfügbarem Fix, nicht sämtliche Schwachstellen.

## Funktionen

### Automatische Issue-Bestätigung

- Begrüßt Benutzer bei neuen Issues.
- Gibt Hinweise für hilfreiche und vollständige Issue-Beschreibungen.
- Erkennt bereits vorhandene Bestätigungen bei erneuter Webhook-Zustellung.

### Benutzerkommunikation

Der Bot stellt strukturierte, deutschsprachige Nachrichten bereit:

- **Issue-Erstellung:** Persönliche Begrüßung, Eingangsbestätigung, Hinweise zur Fehlerbeschreibung und Reproduktion sowie eine Übersicht der verfügbaren Befehle.
- **Hilfe:** Übersicht aller unterstützten Befehle mit Verwendungshinweisen.
- **Kommentarbestätigung:** Automatische Eingangsbestätigung ohne inhaltliche Bewertung.
- **Issue-Status:** Strukturierte Darstellung der verfügbaren Issue-Metadaten einschließlich Assignees und Labels.
- **Pull-Request-Freigabe:** Transparente Darstellung der überprüften Freigabevoraussetzungen sowie eine Checkliste empfohlener weiterer Qualitäts- und Sicherheitsprüfungen.

Automatische Nachrichten werden als solche gekennzeichnet. Die interne Protokollierung erfolgt weiterhin auf Englisch.

### Interaktive Issue-Befehle

| Befehl    | Beschreibung                                                                                             |
| --------- | -------------------------------------------------------------------------------------------------------- |
| `/help`   | Zeigt alle verfügbaren Befehle und Hinweise zu ihrer Verwendung an.                                      |
| `/ack`    | Bestätigt den Eingang des Kommentars und verweist auf das zugehörige Issue.                              |
| `/status` | Zeigt Issue-Nummer, Titel, Status, Autor, Erstellungs- und Aktualisierungsdatum, Assignees sowie Labels. |

Alle benutzerseitigen Bot-Nachrichten werden auf Deutsch ausgegeben. Die Befehle bleiben sprachunabhängig und unterscheiden nicht zwischen Groß- und Kleinschreibung.

Die Statusinformationen entsprechen dem Stand des empfangenen GitHub-Webhook-Events. Für ihre Anzeige sind keine zusätzlichen API-Abfragen erforderlich.

### Automatische Pull-Request-Freigabe

- Gibt neu geöffnete Nicht-Draft-Pull-Requests automatisch frei.
- Verarbeitet Drafts, sobald sie zur Review bereit sind.
- Ignoriert Pull Requests von Bots.
- Vermeidet doppelte Freigaben.

**Wichtig:** Automatische Freigaben stellen kein manuelles Code-Review dar und ersetzen weder menschliche Reviews noch erforderliche Qualitätsprüfungen.

### Zuverlässigkeit und Bereitstellung

- Schutz vor doppelter Webhook-Verarbeitung.
- Fehlerbehandlung und strukturiertes Logging.
- Automatisierte Unit Tests und Qualitätsprüfungen.
- Multi-Stage-Docker-Builds, Non-root-Ausführung, Healthcheck und Graceful Shutdown.
- CI/CD mit GitHub Actions und Veröffentlichung in GHCR.

## Architektur

Die Anwendung verwendet eine ereignisgesteuerte Architektur auf Basis von GitHub-Webhooks und Probot. Eingehende Events werden an spezialisierte Handler weitergeleitet.

```mermaid
flowchart TD
    A[GitHub Repository] -->|Webhook Event| B[Probot]
    B --> C[Event Routing]
    C -->|issues.opened| D[Issue Handler]
    C -->|issue_comment.created| E[Issue Comment Handler]
    C -->|Pull Request Events| F[Pull Request Handler]
    D --> G[GitHub REST API]
    E --> G
    F --> G
    G -->|Create Comment or Review| A
```

### Anwendungskomponenten

| Komponente                 | Aufgabe                                     |
| -------------------------- | ------------------------------------------- |
| `index.ts`                 | Einstiegspunkt und Serverinitialisierung    |
| `app.ts`                   | Registrierung der Event Handler             |
| `issue-handler.ts`         | Verarbeitung neuer Issues                   |
| `issue-comment-handler.ts` | Verarbeitung von Kommentarbefehlen          |
| `pull-request-handler.ts`  | Verarbeitung von Pull-Request-Freigaben     |
| `idempotency.ts`           | Hilfsfunktionen gegen doppelte Verarbeitung |
| `http-error.ts`            | Hilfsfunktionen für HTTP-Fehler             |

### Designprinzipien

- **Separation of Concerns:** Klar abgegrenzte Aufgaben je Handler.
- **Modularität:** Wiederverwendbare Hilfsfunktionen.
- **Testbarkeit:** Unabhängig testbare Komponenten.
- **Idempotenz:** Reduzierung unbeabsichtigter wiederholter Aktionen.
- **Wartbarkeit:** Statische Typisierung und konsistente Schnittstellen durch TypeScript.

## Technologie-Stack

| Technologie               | Zweck                                         |
| ------------------------- | --------------------------------------------- |
| TypeScript                | Typsichere Entwicklung                        |
| Node.js                   | Laufzeitumgebung                              |
| Probot                    | GitHub-App-Framework und Webhook-Verarbeitung |
| Vitest                    | Unit Tests                                    |
| ESLint                    | Statische Codeanalyse                         |
| Prettier                  | Einheitliche Formatierung                     |
| Docker                    | Containerisierung                             |
| GitHub Actions            | Continuous Integration und Delivery           |
| Trivy                     | Schwachstellenscan für Container              |
| GitHub Container Registry | Verteilung von Container-Images               |

## Voraussetzungen

- Node.js 24 oder neuer und npm für lokale Entwicklung.
- Git, GitHub-Konto, registrierte GitHub App und Test-Repository.
- Docker für containerisierte Ausführung.
- Optional ein Smee-Kanal für lokale Webhook-Zustellung.

## GitHub App einrichten

### 1. GitHub App registrieren

**GitHub → Settings → Developer settings → GitHub Apps → New GitHub App**

Einen eindeutigen Namen wählen, die Repository-URL als Homepage URL eintragen, einen öffentlich erreichbaren Webhook-Endpunkt oder Smee-Kanal als Webhook URL angeben und ein starkes, eindeutiges Webhook Secret erzeugen.

### 2. Repository-Berechtigungen konfigurieren

| Berechtigung  | Zugriff        | Zweck                                       |
| ------------- | -------------- | ------------------------------------------- |
| Metadata      | Read-only      | Repository-Metadaten                        |
| Issues        | Read and write | Issues lesen und Kommentare erstellen       |
| Pull requests | Read and write | Pull Requests lesen und Freigaben erstellen |

Weitere Repository-Berechtigungen sind für die implementierten Funktionen nicht erforderlich.

### 3. Events abonnieren

- Issues
- Issue comment
- Pull request

### 4. Privaten Schlüssel erzeugen

In den Einstellungen der GitHub App einen Private Key erzeugen, die `.pem`-Datei herunterladen und sicher ablegen. Niemals in Git einchecken.

### 5. GitHub App installieren

Die App auf dem gewünschten Repository installieren. Für Entwicklung und Tests empfiehlt sich ein separates Test-Repository.

## Konfiguration

Die Anwendung wird über Umgebungsvariablen konfiguriert. Eine lokale `.env` anhand von `.env.example` erstellen.

Windows (PowerShell):

```powershell
Copy-Item .env.example .env
```

Linux oder macOS:

```bash
cp .env.example .env
```

### Umgebungsvariablen

| Variable            | Erforderlich | Standard | Beschreibung                          |
| ------------------- | ------------ | -------- | ------------------------------------- |
| `APP_ID`            | Ja           | —        | GitHub App ID                         |
| `WEBHOOK_SECRET`    | Ja           | —        | Validierung eingehender Webhooks      |
| `PRIVATE_KEY_PATH`  | Bedingt      | —        | Pfad zum privaten Schlüssel           |
| `PRIVATE_KEY`       | Bedingt      | —        | Direkt übergebener privater Schlüssel |
| `PORT`              | Nein         | `3000`   | Serverport                            |
| `LOG_LEVEL`         | Nein         | `info`   | Logging-Level                         |
| `WEBHOOK_PROXY_URL` | Nein         | —        | Webhook-Proxy für lokale Entwicklung  |
| `NODE_ENV`          | Nein         | —        | Anwendungsumgebung                    |
| `HOST`              | Nein         | —        | Bind-Adresse des Servers              |
| `LOG_FORMAT`        | Nein         | —        | Logging-Format                        |

Entweder `PRIVATE_KEY_PATH` oder `PRIVATE_KEY` angeben. Eine Schlüsseldatei wird für lokale Entwicklung und Docker empfohlen. Das Docker-Image setzt standardmäßig `NODE_ENV=production`, `HOST=0.0.0.0`, `PORT=3000` und `LOG_FORMAT=json`.

### Beispielkonfiguration

```dotenv
APP_ID=123456
WEBHOOK_SECRET=your-webhook-secret
PRIVATE_KEY_PATH=./private-key.pem

PORT=3000
LOG_LEVEL=info

# Optional: local webhook forwarding
# WEBHOOK_PROXY_URL=https://smee.io/your-channel
```

Platzhalter durch die Werte der eigenen GitHub App ersetzen.

### Lokale Webhook-Weiterleitung

GitHub benötigt einen öffentlich erreichbaren Endpunkt. [Smee](https://smee.io) kann Webhooks an die lokale Anwendung weiterleiten.

1. Smee-Kanal erstellen.
2. Kanal-URL als Webhook URL der GitHub App konfigurieren.
3. `WEBHOOK_PROXY_URL` in `.env` setzen.
4. Anwendung starten.

Smee dient lokalen Entwicklungs- und Testzwecken, nicht als produktive Webhook-Infrastruktur.

### Umgang mit Zugangsdaten

- `.env` und private Schlüssel niemals committen.
- Ein starkes, eindeutiges Webhook Secret verwenden.
- Produktionszugangsdaten sicher speichern.
- Private Schlüssel in Docker schreibgeschützt mounten.
- Offengelegte Zugangsdaten rotieren.

## Lokale Entwicklung

### 1. Repository klonen

```bash
git clone https://github.com/SagEinmal/lbbw-bot.git
cd lbbw-bot
```

### 2. Abhängigkeiten installieren

```bash
npm ci --include=dev
```

`npm ci` ermöglicht eine reproduzierbare Installation anhand der eingecheckten `package-lock.json`.

### 3. Anwendung konfigurieren

`.env` anhand von `.env.example` erstellen und die GitHub-App-Zugangsdaten wie im Abschnitt Konfiguration eintragen.

### 4. Entwicklungsserver starten

```bash
npm run dev
```

Der Server startet bei Änderungen am Quellcode automatisch neu. Standardport ist `3000`.

### 5. Erreichbarkeit prüfen

`http://localhost:3000/ping` im Browser öffnen. Erwartete Antwort: `PONG`.

### 6. GitHub-Integration prüfen

1. Ein neues Issue im Test-Repository erstellen.
2. Automatische Bestätigung prüfen.
3. Einen Kommentar mit `/help`, `/ack` oder `/status` erstellen.
4. Antwort des Bots prüfen.
5. Als menschlicher Benutzer einen Nicht-Draft-Pull-Request öffnen.
6. Automatische Freigabe prüfen.

### Build und Ausführung

```bash
npm run build
npm start
```

Die kompilierten JavaScript-Dateien liegen in `dist/`.

## Tests und Codequalität

Automatisierte Tests und statische Analyse verbessern Zuverlässigkeit und Wartbarkeit.

### Verfügbare npm-Skripte

| Befehl                 | Beschreibung                        |
| ---------------------- | ----------------------------------- |
| `npm run dev`          | Entwicklungsserver im Watch-Modus   |
| `npm run build`        | TypeScript kompilieren              |
| `npm start`            | Kompilierte Anwendung starten       |
| `npm test`             | Alle Unit Tests ausführen           |
| `npm run test:watch`   | Tests im Watch-Modus                |
| `npm run lint`         | ESLint-Prüfung                      |
| `npm run typecheck`    | Typprüfung ohne Dateigenerierung    |
| `npm run format`       | Formatierung mit Prettier           |
| `npm run format:check` | Formatierung ohne Änderungen prüfen |

### Unit Tests

Vitest verwendet gemockte GitHub-API-Interaktionen für deterministische Tests ohne GitHub-Zugangsdaten oder Netzwerkverbindung zu GitHub.

| Testbereich           | Anzahl |
| --------------------- | -----: |
| Issue Handler         |      9 |
| Issue Comment Handler |     25 |
| Pull Request Handler  |     23 |
| Idempotency           |      9 |
| HTTP Error            |      7 |
| **Gesamt**            | **73** |

```bash
npm test
```

### Qualitätsprüfungen

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

Die Prüfungen umfassen Formatierung, Linting, Typkorrektheit, Anwendungsverhalten, Kompilierung und bekannte Schwachstellen in Produktionsabhängigkeiten. Dieselben Prüfungen sind in CI integriert.

### Plattformübergreifende Zeilenenden

Das Projekt verwendet einheitliche LF-Zeilenenden, um eine konsistente Entwicklungsumgebung unter Windows, Linux und in Docker-Containern sicherzustellen.

- `.gitattributes` definiert die repositoryweiten Regeln für Zeilenenden.
- `.prettierrc.json` erzwingt LF bei der Codeformatierung.
- Windows-spezifische Batch-Skripte verwenden weiterhin CRLF.

Dadurch werden plattformabhängige Formatierungsfehler und unnötige Änderungen in Git-Diffs vermieden.

## Docker

Docker stellt eine konsistente und reproduzierbare Laufzeitumgebung bereit.

### Docker-Image-Architektur

Der Multi-Stage-Build basiert auf `node:24-slim`.

```mermaid
flowchart TD
    A[Source Code and Dependency Manifests] --> B[Build Stage]
    B --> C[Install Dependencies]
    C --> D[Compile TypeScript]
    D --> E[Remove Development Dependencies]
    E --> F[Runtime Stage]
    F --> G[Production Dependencies and Compiled Code]
    G --> H[Non-root Container]
```

### Build Stage

- Installation mit `npm ci`.
- Kompilierung von TypeScript nach JavaScript.
- Entfernen von Entwicklungsabhängigkeiten mit `npm prune --omit=dev`.
- Docker-Layer-Caching vermeidet unnötige Installationen.

### Runtime Stage

- Kompilierter Code und Produktionsabhängigkeiten.
- Ausführung als unprivilegierter Benutzer `node`.
- `NODE_ENV=production`, Bind-Adresse `0.0.0.0:3000`.
- Strukturiertes JSON-Logging und integrierter Healthcheck.

Dadurch werden Image-Größe und Angriffsfläche reduziert.

### Docker-Image bauen

```bash
docker build -t github-issue-bot:local .
```

### Container starten

Mit konfigurierter `.env` und lokal vorhandenem privaten Schlüssel (PowerShell):

```powershell
docker run -d `
  --name github-issue-bot `
  -p 3000:3000 `
  --env-file .env `
  -e PRIVATE_KEY_PATH=/run/secrets/private-key.pem `
  -v "C:/path/to/private-key.pem:/run/secrets/private-key.pem:ro" `
  github-issue-bot:local
```

Den Pfad ersetzen. Der Schlüssel wird schreibgeschützt gemountet und ist nicht Teil des Images.

### Container-Verwaltung

```bash
docker ps
docker logs -f github-issue-bot
docker inspect --format '{{.State.Health.Status}}' github-issue-bot
docker stop github-issue-bot
docker rm github-issue-bot
```

### Healthcheck

| Parameter      | Wert        |
| -------------- | ----------- |
| Endpunkt       | `/ping`     |
| Intervall      | 30 Sekunden |
| Timeout        | 5 Sekunden  |
| Startperiode   | 10 Sekunden |
| Wiederholungen | 3           |

Der Healthcheck nutzt Node.js `fetch` ohne zusätzliche Abhängigkeit wie `curl`. Er prüft die Erreichbarkeit der Anwendung, nicht GitHub-API-Konnektivität oder Zugangsdaten.

### Docker Build Context

`.dockerignore` schließt lokale Umgebungsdateien, private Schlüssel, lokale Abhängigkeiten, generierte Build-Artefakte, Tests, Git-Metadaten und Dokumentation aus.

## GitHub Container Registry (GHCR)

Image-Repository: `ghcr.io/sageinmal/lbbw-bot`.

### Image-Tags

| Tag                 | Beschreibung                                                    |
| ------------------- | --------------------------------------------------------------- |
| `latest`            | Letzter erfolgreich veröffentlichter Build des Default-Branches |
| `sha-<commit>`      | Image zu einem bestimmten Git-Commit                            |
| Semantische Version | Versioniertes Image aus passenden Git-Versionstags              |

Commit-basierte Tags verbessern die Nachvollziehbarkeit.

### Registry-Authentifizierung

Bei privaten Packages einen klassischen GitHub Personal Access Token mit `read:packages` und Zugriff auf das Package verwenden.

```bash
docker login ghcr.io -u YOUR_GITHUB_USERNAME
```

Den Token bei der Passwortabfrage eingeben. Öffentliche Packages benötigen keine Anmeldung.

### Veröffentlichtes Image herunterladen

```bash
docker pull ghcr.io/sageinmal/lbbw-bot:latest
```

### Veröffentlichtes Image starten

```powershell
docker run -d `
  --name github-issue-bot-ghcr `
  -p 3000:3000 `
  --env-file .env `
  -e PRIVATE_KEY_PATH=/run/secrets/private-key.pem `
  -v "C:/path/to/private-key.pem:/run/secrets/private-key.pem:ro" `
  ghcr.io/sageinmal/lbbw-bot:latest
```

Das veröffentlichte Image benötigt keine lokale Node.js-Installation und keinen lokalen Build. Für kontrollierte Deployments empfiehlt sich ein konkreter Image-Digest statt des veränderlichen `latest`-Tags.

## CI/CD-Pipeline

GitHub Actions automatisiert Qualitätsprüfungen, Tests, Container-Builds, Sicherheitsprüfungen und Veröffentlichung. Der Workflow liegt in `.github/workflows/ci.yml`.

### Workflow-Trigger

| Event                | Qualität | Docker-Build | Smoke Tests | Scan | Veröffentlichung |
| -------------------- | -------- | ------------ | ----------- | ---- | ---------------- |
| Pull Request         | Ja       | Ja           | Ja          | Ja   | Nein             |
| Push auf `main`      | Ja       | Ja           | Ja          | Ja   | Ja               |
| Push eines `v*`-Tags | Ja       | Ja           | Ja          | Ja   | Ja               |

Ältere parallele Workflow-Ausführungen derselben Git-Referenz werden bei einem neuen Lauf abgebrochen.

### Pipeline-Architektur

```mermaid
flowchart TD
    A[Pull Request / Push / Version Tag] --> B[Quality Job]
    B --> C[Install Dependencies]
    C --> D[Formatting and Linting]
    D --> E[Type Checking]
    E --> F[Unit Tests]
    F --> G[TypeScript Build]
    G --> H[Dependency Audit]
    H --> I[Docker Job]
    I --> J[Build Container Image]
    J --> K[Container Smoke Tests]
    K --> L[Trivy Security Scan]
    L --> M{Pull Request?}
    M -->|Yes| N[Validation Complete]
    M -->|No| O[Authenticate to GHCR]
    O --> P[Publish Container Image]
```

### Job 1: Quality

Auf einem Ubuntu-Runner mit Node.js 24:

1. Repository auschecken.
2. Node.js und npm-Caching konfigurieren.
3. Abhängigkeiten mit `npm ci` installieren.
4. Prettier-Formatierung prüfen.
5. ESLint ausführen.
6. TypeScript-Typen prüfen.
7. Vitest-Unit-Tests ausführen.
8. Anwendung kompilieren.
9. Produktionsabhängigkeiten auf hohe und kritische Schwachstellen prüfen.

Der Docker-Job startet nur bei erfolgreichem Quality-Job.

### Job 2: Docker

1. Repository auschecken.
2. Docker Buildx konfigurieren.
3. Image-Tags und Metadaten generieren.
4. Image bauen und in den lokalen Docker-Daemon laden.
5. Smoke Tests ausführen.
6. Image mit Trivy scannen.
7. Bei geeigneten Events bei GHCR authentifizieren.
8. Das zuvor validierte Image taggen und veröffentlichen.

Das Image wird nur einmal gebaut. Das getestete und gescannte Image wird ohne erneuten Build veröffentlicht.

### Container Smoke Tests

| Test                     | Erwartetes Ergebnis                       |
| ------------------------ | ----------------------------------------- |
| Containerstart           | Anwendung startet erfolgreich             |
| HTTP-Erreichbarkeit      | `/ping` liefert `PONG`                    |
| Graceful Shutdown        | Exit-Code `0` nach SIGTERM                |
| Fehlendes Webhook Secret | Start verweigert, Exit-Code ungleich null |

Ein temporärer RSA-Schlüssel und Testzugangsdaten werden erzeugt. Echte GitHub-App-Zugangsdaten sind nicht erforderlich.

### Sicherheitsprüfungen

#### npm Audit

```bash
npm audit --omit=dev --audit-level=high
```

Die Prüfung der Produktionsabhängigkeiten schlägt bei hohen oder kritischen Schwachstellen fehl.

#### Trivy

| Einstellung                        | Wert     |
| ---------------------------------- | -------- |
| Schweregrad                        | CRITICAL |
| Schwachstellen ohne Fix ignorieren | Ja       |
| Exit-Code bei passenden Funden     | 1        |

Kritische Schwachstellen mit verfügbarem Fix verhindern die Veröffentlichung. Die Prüfungen garantieren keine vollständige Schwachstellenfreiheit.

### Container-Image-Veröffentlichung

Veröffentlichung nach erfolgreichen Qualitätsprüfungen, Smoke Tests und Scans. Bei Pull Requests ist sie deaktiviert. Die Authentifizierung erfolgt über `GITHUB_TOKEN` ohne separat konfiguriertes Registry-Passwort.

### Pipeline-Berechtigungen

| Berechtigung        | Quality-Job   | Docker-Job |
| ------------------- | ------------- | ---------- |
| Repository contents | Read          | Read       |
| Packages            | Nicht erteilt | Write      |

Standardmäßig gelten nur Leserechte für Repository-Inhalte. Der Docker-Job erhält zusätzliche Package-Schreibrechte.

### Build-Optimierung

- npm-Abhängigkeitscache.
- Docker-Layer-Cache über GitHub Actions.
- Ein einziger Image-Build für Tests, Scan und Veröffentlichung.
- Abbruch veralteter Workflow-Läufe.

Der Verzicht auf einen zweiten Build reduziert das Risiko von Abweichungen zwischen validiertem und veröffentlichtem Image.

### Continuous Delivery

Die Pipeline erstellt und veröffentlicht Images automatisch nach erfolgreicher Validierung. Ein produktives Deployment ist nicht Teil des Projekts. Veröffentlichte Images können unabhängig mit Docker oder einer kompatiblen Laufzeit eingesetzt werden.

## Sicherheitsaspekte

Sicherheit wird bei Konfiguration, GitHub-Berechtigungen, Container-Ausführung und CI/CD berücksichtigt.

### Webhook-Validierung

Probot validiert eingehende Webhooks mit dem konfigurierten Secret. Im Produktionsmodus wird der Start verweigert, wenn das Secret fehlt, leer ist, nur aus Leerzeichen besteht oder dem unsicheren Standard `development` entspricht (auch mit umgebenden Leerzeichen). Ein starkes, eindeutiges Secret bleibt erforderlich.

### Umgang mit Zugangsdaten

- Zugangsdaten über Umgebungsvariablen und Schlüsseldateien.
- Ausschluss privater Schlüssel und lokaler Umgebungsdateien aus Git und sensibler Dateien aus dem Build-Kontext.
- Schreibgeschützte Schlüssel-Mounts.
- Temporäre Zugangsdaten für CI-Smoke-Tests.
- GHCR-Veröffentlichung über `GITHUB_TOKEN`.

### Least Privilege

Die GitHub App fordert nur notwendige Repository-Rechte an. CI verwendet standardmäßig Leserechte und zusätzliche Package-Schreibrechte für den Docker-Job. Der Container läuft ohne Root-Rechte.

### Automatische Pull-Request-Freigaben

Die automatische Freigabe ist Bestandteil der Aufgabenstellung. Sie bestätigt weder Korrektheit noch Sicherheit oder Compliance des Codes. Der Bot weist ausdrücklich darauf hin, dass kein manuelles Code-Review stattgefunden hat.

Für produktive Umgebungen sind unabhängige menschliche Reviews, geeignete Branch-Protection-Regeln oder Rulesets und erfolgreiche CI-Prüfungen erforderlich. Automatische Freigaben dürfen verpflichtende menschliche Reviews nicht umgehen.

### Schutz vor doppelter Verarbeitung

GitHub-Webhooks können mehrfach zugestellt werden. Persistente HTML-Marker in Kommentaren und Reviews kennzeichnen bereits ausgeführte Aktionen. Eine In-Memory-Map verhindert parallele Verarbeitung derselben Operation innerhalb einer Instanz. Bei der Markerprüfung wird auch geprüft, ob der Inhalt von einem Bot stammt. Damit wird ohne externe Datenbank Schutz gegen typische doppelte Zustellungen erreicht.

### Abhängigkeits- und Container-Sicherheit

npm Audit prüft Produktionsabhängigkeiten, Trivy scannt Container-Images vor der Veröffentlichung. Diese Maßnahmen ersetzen weder regelmäßige Wartung noch Sicherheitsreviews oder Produktionsmonitoring.

### Supply-Chain-Sicherheit

- GitHub Actions auf vollständige Commit-SHAs gepinnt; Versionen sind dokumentiert.
- Installation anhand des eingecheckten Lockfiles.
- Audit der Produktionsabhängigkeiten.
- Image-Scan vor Veröffentlichung.
- Veröffentlichung des validierten Images ohne erneuten Build.

Diese Maßnahmen verbessern Nachvollziehbarkeit, Build-Konsistenz und Schutz vor Supply-Chain-Risiken.

## Bekannte Einschränkungen

Die Architektur bleibt bewusst schlank und konzentriert sich auf die Aufgabenstellung.

### Horizontale Skalierung

Der parallele Duplikatschutz per In-Memory-Map ist auf einen Prozess beschränkt. Mehrere Instanzen können gleichzeitig doppelte Kommentare oder Reviews erzeugen. Horizontale Skalierung benötigt einen gemeinsamen Lock oder persistenten Idempotenzspeicher.

### Automatische Freigabepolitik

Der Bot analysiert keinen Quellcode vor der Freigabe geeigneter Nicht-Draft-Pull-Requests. Konfigurierbare Freigaberegeln, Autoren-Allowlisten und automatische Code-Reviews sind nicht implementiert.

### Markerbasierte Idempotenz

Marker bleiben über Neustarts erhalten, solange die GitHub-Inhalte bestehen. Entfernen oder Ändern der Marker kann die Duplikaterkennung beeinträchtigen. Es wird geprüft, ob Inhalte von einem Bot stammen, nicht dessen exakte Identität. Marker und In-Memory-Locking bieten keine strikte Exactly-once-Garantie.

### GitHub-API-Verfügbarkeit

Die Anwendung hängt von der GitHub API und deren Rate Limits ab. API-Fehler bei Pull-Request-Freigaben einschließlich HTTP 422 werden geloggt und weitergegeben. Fehlgeschlagene Webhook-Zustellungen können in GitHub eingesehen und manuell erneut zugestellt werden. Eine persistente Retry-Queue oder eigene automatische erneute Zustellung ist nicht implementiert. Permanente Fehler können manuelle Eingriffe erfordern.

### Health Monitoring

`/ping` prüft die Erreichbarkeit des Servers, nicht GitHub-API-Konnektivität, Gültigkeit der Zugangsdaten, erfolgreiche Webhook-Verarbeitung oder verbleibende API-Rate-Limits.

### Produktives Deployment

Das Projekt bietet eine containerisierte Anwendung und automatisierte Delivery-Pipeline. Außerhalb des Umfangs liegen Container-Orchestrierung, automatisiertes Produktionsdeployment, Hochverfügbarkeit, zentrales Monitoring und Alerting, externes Secret Management und verteilte Event-Verarbeitung.

### Weitere Supply-Chain-Sicherheit

Mögliche Erweiterungen sind das Pinnen von Docker-Basisimages auf Digests, SBOM-Erstellung, Image-Signierung, strengere Scan-Regeln sowie regelmäßige Prüfung und Aktualisierung gepinnter Actions. Hohe Schwachstellen und Schwachstellen ohne Fix blockieren die aktuelle Container-Veröffentlichung nicht.

## Projektstruktur

```text
lbbw-bot/
├── .github/
│   └── workflows/
│       └── ci.yml
├── src/
│   ├── handlers/
│   │   ├── issue-handler.ts
│   │   ├── issue-comment-handler.ts
│   │   └── pull-request-handler.ts
│   ├── utils/
│   │   ├── http-error.ts
│   │   └── idempotency.ts
│   ├── app.ts
│   └── index.ts
├── tests/
│   ├── handlers/
│   │   ├── issue-handler.test.ts
│   │   ├── issue-comment-handler.test.ts
│   │   └── pull-request-handler.test.ts
│   ├── helpers/
│   │   ├── fake-github.ts
│   │   └── probot-mock.ts
│   └── utils/
│       ├── http-error.test.ts
│       └── idempotency.test.ts
├── .dockerignore
├── .env.example
├── .gitattributes
├── .gitignore
├── .prettierrc.json
├── Dockerfile
├── eslint.config.js
├── package-lock.json
├── package.json
├── README.md
├── README.de.md
├── tsconfig.json
└── tsconfig.typecheck.json
```

### Verzeichnisaufgaben

| Verzeichnis          | Aufgabe                        |
| -------------------- | ------------------------------ |
| `src/`               | Anwendungsquellcode            |
| `src/handlers/`      | GitHub-Webhook-Handler         |
| `src/utils/`         | Gemeinsame Hilfsfunktionen     |
| `tests/handlers/`    | Unit Tests für Event Handler   |
| `tests/helpers/`     | Mocks und Testhilfsfunktionen  |
| `tests/utils/`       | Unit Tests für Hilfsfunktionen |
| `.github/workflows/` | CI/CD-Workflow-Definitionen    |

Generierte Dateien, installierte Abhängigkeiten, lokale Konfiguration und private Schlüssel werden bewusst nicht versioniert.
