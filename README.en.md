# GitHub Issue Bot

English | [Deutsch](README.md)

An event-driven GitHub App built with TypeScript and Probot to automate issues and pull requests. The project demonstrates maintainable software development, containerization and automated continuous delivery.

## Features

- Automatic acknowledgment and guidance for new issues.
- Commands `/help`, `/ack` and `/status` at the beginning of issue comments (case-insensitive).
- Configurable automatic approval of human-authored, non-draft pull requests.
- Duplicate detection, structured logging, non-root container, health check and graceful shutdown.

All user-facing bot messages are in German; internal logs are in English.

## Quick Start (Windows / PowerShell)

Prerequisites: Git, Docker and an installed GitHub App with a private key and webhook secret. The [setup guide](docs/SETUP.md) explains permissions, events and local webhook forwarding via Smee.

```powershell
git clone https://github.com/SagEinmal/lbbw-bot.git
cd lbbw-bot
Copy-Item .env.example .env
```

Set `APP_ID`, `WEBHOOK_SECRET`, `PRIVATE_KEY_PATH` and, for local Smee tests, `WEBHOOK_PROXY_URL` in `.env`. Never commit credentials.

```powershell
docker pull ghcr.io/sageinmal/lbbw-bot:latest
docker run -d --name github-issue-bot -p 127.0.0.1:3000:3000 --env-file .env -e PRIVATE_KEY_PATH=/run/secrets/private-key.pem -v "C:/path/to/private-key.pem:/run/secrets/private-key.pem:ro" ghcr.io/sageinmal/lbbw-bot:latest
```

Replace the host path in the mount. Keep the container-internal key path unchanged. Alternatively, build the image locally; see [Setup](docs/SETUP.md).

```powershell
Invoke-RestMethod http://localhost:3000/ping
docker logs -f github-issue-bot
```

Expect `PONG`. Open an issue in the test repository, try the three commands and open a fresh pull request to verify the configured approval mode.

## Approval configuration

| AUTO_APPROVE | APPROVE_MODE       | Behavior                                             |
| ------------ | ------------------ | ---------------------------------------------------- |
| `true`       | `all`              | All eligible human authors (assignment default)      |
| `true`       | `trusted`          | Only `OWNER`, `MEMBER`, `COLLABORATOR`               |
| `false`      | `all` or `trusted` | No automatic approvals; issue features remain active |

Invalid values prevent startup. For production, `AUTO_APPROVE=false` is recommended. Automated approvals are not code reviews and must not replace mandatory human reviews. Trusted mode checks author association, not code quality.

## Development and quality

With Node.js 24 and npm:

```powershell
npm ci --include=dev
npm run dev
```

In a separate terminal:

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

GitHub Actions checks the code, builds the image once, runs smoke tests and a Trivy scan, and publishes the validated image on pushes to `main` or version tags. See [Operations](docs/OPERATIONS.md) for the scan policy and its limitations.

## Documentation

- [Setup](docs/SETUP.md): GitHub App, configuration, Docker and local development.
- [Architecture](docs/ARCHITECTURE.md): Event processing, components and idempotency.
- [Operations](docs/OPERATIONS.md): Operations, CI/CD, security and troubleshooting.
- [Design decisions](docs/DESIGN_DECISIONS.md): Assumptions, trade-offs and limitations.

Windows is the primary local testing environment. The application runs in a Linux container and CI runs on Ubuntu. Other host platforms are possible but have not been explicitly validated. Deployment is designed for a single bot instance.
