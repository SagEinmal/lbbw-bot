# GitHub Issue Bot

English | [Deutsch](README.de.md)

A GitHub App built with TypeScript and Probot that automates issue acknowledgments, issue comment commands, and pull request approvals.

The project demonstrates the development, testing, containerization, and automated delivery of an event-driven GitHub integration.

It focuses on maintainability, reliability, security, and reproducible builds.

## Quick Start

The bot acknowledges new issues, responds to `/help`, `/ack`, and `/status`, and automatically approves eligible pull requests.

### 1. Prepare GitHub

Create a GitHub App, install it on a test repository, and configure its webhook secret and private key. Grant Issues and Pull requests read/write access and Metadata read access. Subscribe to Issues, Issue comment, and Pull request events. For local testing, use a [Smee](https://smee.io) channel as the webhook URL. See [GitHub App Setup](#github-app-setup).

### 2. Configure

```powershell
git clone https://github.com/SagEinmal/lbbw-bot.git
cd lbbw-bot
Copy-Item .env.example .env
```

Set the following values in `.env`:

```dotenv
APP_ID=your-app-id
WEBHOOK_SECRET=your-webhook-secret
PRIVATE_KEY_PATH=./private-key.pem
WEBHOOK_PROXY_URL=https://smee.io/your-channel
```

Never commit credentials. The proxy URL is optional when using a directly accessible webhook endpoint.

### 3. Run with Docker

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

Replace the private key path. If the package is private, authenticate to GHCR first (see [Registry Authentication](#registry-authentication)).

### 4. Verify

```powershell
Invoke-RestMethod http://localhost:3000/ping
docker logs -f github-issue-bot
```

Expect `PONG`. In the test repository, open an issue, try the three commands, and open a non-draft pull request as a human user. Verify the corresponding comments and automated approval. Automated approvals are not human code reviews.

### 5. Develop and validate

With Node.js 24 and npm installed:

```bash
npm ci --include=dev
npm run dev
```

Run the quality checks in a separate terminal:

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

The project has 73 unit tests. CI builds the image once, smoke-tests and scans it, then publishes the validated image on eligible events. Trivy blocks critical vulnerabilities with available fixes, not all vulnerabilities. See [CI/CD Pipeline](#cicd-pipeline) and [Known Limitations](#known-limitations).

## Features

### Automatic Issue Acknowledgment

- Welcomes users when a new issue is opened.
- Provides guidance on submitting useful and complete issue descriptions.
- Detects and skips duplicate acknowledgment comments during webhook redelivery.

### User-facing communication

The bot provides structured messages in German:

- **Issue creation:** Personal greeting, acknowledgment, guidance on describing and reproducing problems, and an overview of available commands.
- **Help:** Overview of all supported commands and usage instructions.
- **Comment acknowledgment:** Automated acknowledgment without evaluating the comment's content.
- **Issue status:** Structured presentation of available issue metadata, including assignees and labels.
- **Pull request approval:** Transparent explanation of the evaluated approval conditions and a checklist of recommended quality and security checks.

Automated messages are explicitly identified as such. Internal logging remains in English.

### Interactive Issue Commands

The bot responds to the following commands in issue comments:

| Command   | Description                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| `/help`   | Displays all available commands and instructions on how to use them.                                        |
| `/ack`    | Acknowledges the user's comment and references the associated issue.                                        |
| `/status` | Displays the issue number, title, state, author, creation and last update timestamps, assignees and labels. |

All user-facing bot messages are written in German. Commands remain language-independent and case-insensitive.

The status information reflects the data available in the received GitHub webhook event. No additional API requests are required to display it.

### Automated Pull Request Approval

- Automatically approves newly opened, non-draft pull requests.
- Handles draft pull requests once they are marked as ready for review.
- Ignores pull requests created by bots.
- Detects and skips duplicate approval reviews.

**Important:** Automated approvals do not represent a manual code review and must not replace human review or required quality checks.

### Reliability and Delivery

- Duplicate webhook handling.
- Error handling and structured logging.
- Automated unit tests and code quality checks.
- Multi-stage Docker builds.
- Non-root container execution.
- Container health checks and graceful shutdown.
- Automated CI/CD pipeline using GitHub Actions.
- Container image publishing to GitHub Container Registry (GHCR).

## Architecture

The application follows an event-driven architecture based on GitHub webhooks and the Probot framework.

Incoming webhook events are routed to dedicated handlers responsible for processing specific GitHub events.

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

### Application Components

| Component                  | Responsibility                                     |
| -------------------------- | -------------------------------------------------- |
| `index.ts`                 | Application entry point and server initialization. |
| `app.ts`                   | Registration of GitHub event handlers.             |
| `issue-handler.ts`         | Processing newly opened issues.                    |
| `issue-comment-handler.ts` | Processing commands in issue comments.             |
| `pull-request-handler.ts`  | Processing pull request approval events.           |
| `idempotency.ts`           | Utilities for duplicate processing prevention.     |
| `http-error.ts`            | Utilities for HTTP error handling.                 |

### Design Principles

- **Separation of concerns:** Each event handler has a clearly defined responsibility.
- **Modularity:** Shared functionality is extracted into reusable utilities.
- **Testability:** Individual components can be tested independently.
- **Idempotency:** Duplicate processing is addressed to reduce unintended repeated actions.
- **Maintainability:** TypeScript provides static typing and supports consistent interfaces.

## Technology Stack

| Technology                | Purpose                                     |
| ------------------------- | ------------------------------------------- |
| TypeScript                | Type-safe application development           |
| Node.js                   | Application runtime                         |
| Probot                    | GitHub App framework and webhook processing |
| Vitest                    | Automated unit testing                      |
| ESLint                    | Static code analysis                        |
| Prettier                  | Consistent code formatting                  |
| Docker                    | Containerization                            |
| GitHub Actions            | Continuous integration and delivery         |
| Trivy                     | Container vulnerability scanning            |
| GitHub Container Registry | Container image distribution                |

## Prerequisites

Before running the application, ensure that the following requirements are met:

- Node.js 24 or later
- npm
- Git
- A GitHub account
- A registered GitHub App
- Access to a GitHub repository for testing
- Docker (required for containerized execution)

For local webhook development, a Smee channel can optionally be used.

## GitHub App Setup

### 1. Register a GitHub App

Navigate to:

**GitHub → Settings → Developer settings → GitHub Apps → New GitHub App**

Configure the following settings:

- **GitHub App name:** Choose a unique name.
- **Homepage URL:** Use the project repository URL.
- **Webhook URL:** Use a publicly accessible webhook endpoint or a Smee channel for local development.
- **Webhook secret:** Generate a strong, unique secret.

### 2. Configure Repository Permissions

The GitHub App requires the following repository permissions:

| Permission    | Access         | Purpose                                        |
| ------------- | -------------- | ---------------------------------------------- |
| Metadata      | Read-only      | Access basic repository information            |
| Issues        | Read and write | Read issues and create comments                |
| Pull requests | Read and write | Read pull requests and submit approval reviews |

No additional repository permissions are required for the implemented functionality.

### 3. Subscribe to Events

Enable the following webhook events:

- Issues
- Issue comment
- Pull request

### 4. Generate a Private Key

After registering the GitHub App:

1. Navigate to the GitHub App settings.
2. Generate a private key.
3. Download the `.pem` file.
4. Store the private key in a secure location.

Never commit the private key to version control.

### 5. Install the GitHub App

Install the GitHub App on the repository where the bot should operate.

For development and testing, using a dedicated test repository is recommended.

## Configuration

The application uses environment variables for configuration.

Create a local `.env` file based on the provided `.env.example` template.

On Windows (PowerShell):

```powershell
Copy-Item .env.example .env
```

On Linux or macOS:

```bash
cp .env.example .env
```

### Environment Variables

| Variable            | Required    | Default | Description                               |
| ------------------- | ----------- | ------- | ----------------------------------------- |
| `APP_ID`            | Yes         | —       | GitHub App identifier                     |
| `WEBHOOK_SECRET`    | Yes         | —       | Secret used to validate incoming webhooks |
| `PRIVATE_KEY_PATH`  | Conditional | —       | Path to the GitHub App private key        |
| `PRIVATE_KEY`       | Conditional | —       | GitHub App private key provided directly  |
| `PORT`              | No          | `3000`  | Application server port                   |
| `LOG_LEVEL`         | No          | `info`  | Application logging level                 |
| `WEBHOOK_PROXY_URL` | No          | —       | Webhook proxy URL for local development   |
| `NODE_ENV`          | No          | —       | Application environment                   |
| `HOST`              | No          | —       | Server bind address                       |
| `LOG_FORMAT`        | No          | —       | Application logging format                |

Provide either `PRIVATE_KEY_PATH` or `PRIVATE_KEY`.

For local development and container execution, using a private key file is recommended.

The Docker image sets `NODE_ENV=production`, `HOST=0.0.0.0`, `PORT=3000`, and `LOG_FORMAT=json` by default.

### Example Configuration

```dotenv
APP_ID=123456
WEBHOOK_SECRET=your-webhook-secret
PRIVATE_KEY_PATH=./private-key.pem

PORT=3000
LOG_LEVEL=info

# Optional: local webhook forwarding
# WEBHOOK_PROXY_URL=https://smee.io/your-channel
```

Replace all placeholder values with the corresponding GitHub App configuration.

### Local Webhook Forwarding

GitHub requires a publicly accessible endpoint to deliver webhook events.

For local development, [Smee](https://smee.io) can be used to forward incoming webhooks to the locally running application.

1. Create a new Smee channel.
2. Configure the channel URL as the GitHub App webhook URL.
3. Set `WEBHOOK_PROXY_URL` in the local `.env` file.
4. Start the application.

Smee is intended for local development and testing, not as a production webhook infrastructure.

### Credential Management

- Never commit `.env` files or private keys.
- Use a strong and unique webhook secret.
- Store production credentials securely.
- Mount private keys as read-only files when running the application in Docker.
- Rotate credentials if they have been exposed.

## Local Development

### 1. Clone the Repository

```bash
git clone https://github.com/SagEinmal/lbbw-bot.git
cd lbbw-bot
```

### 2. Install Dependencies

```bash
npm ci --include=dev
```

Using `npm ci` ensures a reproducible installation based on the committed `package-lock.json`.

### 3. Configure the Application

Create a `.env` file using the provided `.env.example` template and configure the required GitHub App credentials as described in the Configuration section.

### 4. Start the Development Server

```bash
npm run dev
```

The development server automatically restarts when application source files change.

By default, the application listens on port `3000`.

### 5. Verify Application Availability

Open the following endpoint in a browser:

```text
http://localhost:3000/ping
```

The expected response is:

```text
PONG
```

### 6. Verify GitHub Integration

After starting the application and configuring webhook delivery:

1. Create a new issue in the test repository.
2. Verify that the bot posts an acknowledgment comment.
3. Add a comment containing `/help`, `/ack`, or `/status`.
4. Verify the corresponding bot response.
5. Open a non-draft pull request using a human account.
6. Verify that the bot submits an automated approval review.

### Build and Run

To compile and run the application without development watch mode:

```bash
npm run build
npm start
```

The compiled JavaScript files are generated in the `dist/` directory.

## Testing & Code Quality

The project uses automated tests and static analysis to improve reliability and maintainability.

### Available npm Scripts

| Command                | Description                                        |
| ---------------------- | -------------------------------------------------- |
| `npm run dev`          | Start the development server in watch mode         |
| `npm run build`        | Compile TypeScript into JavaScript                 |
| `npm start`            | Run the compiled application                       |
| `npm test`             | Execute all unit tests                             |
| `npm run test:watch`   | Run tests in watch mode                            |
| `npm run lint`         | Check the code using ESLint                        |
| `npm run typecheck`    | Validate TypeScript types without generating files |
| `npm run format`       | Format project files using Prettier                |
| `npm run format:check` | Check formatting without modifying files           |

### Unit Tests

Unit tests are implemented using Vitest.

GitHub API interactions are mocked to allow deterministic testing without requiring GitHub credentials or a network connection to GitHub.

The verified test suite consists of 73 tests across five test files.

| Test area             | Number |
| --------------------- | -----: |
| Issue Handler         |      9 |
| Issue Comment Handler |     25 |
| Pull Request Handler  |     23 |
| Idempotency           |      9 |
| HTTP Error            |      7 |
| **Total**             | **73** |

Run all tests:

```bash
npm test
```

### Quality Checks

Before submitting changes, run the following checks:

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

These checks validate:

- Consistent code formatting.
- Compliance with linting rules.
- TypeScript type correctness.
- Application behavior through unit tests.
- Successful compilation.
- Known security vulnerabilities in production dependencies.

The same quality checks are integrated into the CI pipeline.

### Cross-platform line endings

The project uses consistent LF line endings to ensure a consistent development environment across Windows, Linux, and Docker containers.

- `.gitattributes` defines repository-wide line-ending rules.
- `.prettierrc.json` enforces LF during code formatting.
- Windows-specific batch scripts continue to use CRLF.

This prevents platform-dependent formatting failures and unnecessary changes in Git diffs.

## Docker

The application is containerized using Docker to provide a consistent and reproducible runtime environment.

### Docker Image Architecture

The Dockerfile uses a multi-stage build based on `node:24-slim`.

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

- Installs dependencies using `npm ci`.
- Compiles TypeScript into JavaScript.
- Removes development dependencies using `npm prune --omit=dev`.
- Uses Docker layer caching to avoid unnecessary dependency installations.

### Runtime Stage

- Contains compiled application code and production dependencies.
- Runs as the unprivileged `node` user.
- Sets `NODE_ENV=production`.
- Listens on `0.0.0.0:3000`.
- Uses structured JSON logging.
- Provides an integrated container health check.

This approach reduces the final image size and limits the runtime attack surface.

### Build the Docker Image

From the repository root:

```bash
docker build -t github-issue-bot:local .
```

### Run the Container

Ensure that the `.env` file is configured and that the GitHub App private key is available locally.

Example using Windows PowerShell:

```powershell
docker run -d `
  --name github-issue-bot `
  -p 3000:3000 `
  --env-file .env `
  -e PRIVATE_KEY_PATH=/run/secrets/private-key.pem `
  -v "C:/path/to/private-key.pem:/run/secrets/private-key.pem:ro" `
  github-issue-bot:local
```

Replace `C:/path/to/private-key.pem` with the actual location of the private key.

The private key is mounted as a read-only file and is not included in the Docker image.

### Container Management

Check the container status:

```bash
docker ps
```

View application logs:

```bash
docker logs -f github-issue-bot
```

Inspect the container health status:

```bash
docker inspect --format '{{.State.Health.Status}}' github-issue-bot
```

Stop the container:

```bash
docker stop github-issue-bot
```

Remove the container:

```bash
docker rm github-issue-bot
```

### Health Check

The Docker image includes a health check that periodically requests the application's `/ping` endpoint.

| Parameter    | Value      |
| ------------ | ---------- |
| Endpoint     | `/ping`    |
| Interval     | 30 seconds |
| Timeout      | 5 seconds  |
| Start period | 10 seconds |
| Retries      | 3          |

The health check uses Node.js built-in `fetch`, avoiding additional runtime dependencies such as `curl`.

The health check verifies application availability but does not validate connectivity to the GitHub API or the validity of GitHub App credentials.

### Docker Build Context

The `.dockerignore` file excludes unnecessary and sensitive files from the build context, including:

- Local environment files.
- Private keys.
- Local dependencies.
- Generated build artifacts.
- Test files.
- Git metadata.
- Documentation.

## GitHub Container Registry (GHCR)

The CI/CD pipeline publishes container images to GitHub Container Registry.

Image repository:

```text
ghcr.io/sageinmal/lbbw-bot
```

### Image Tags

| Tag              | Description                                                 |
| ---------------- | ----------------------------------------------------------- |
| `latest`         | Latest successfully published build from the default branch |
| `sha-<commit>`   | Image associated with a specific Git commit                 |
| Semantic version | Versioned image generated from matching Git version tags    |

Commit-based tags improve traceability between source code and published container images.

### Registry Authentication

If the container package is private, authenticate using a GitHub Personal Access Token (classic) with the required `read:packages` permission and access to the package.

```bash
docker login ghcr.io -u YOUR_GITHUB_USERNAME
```

Enter the token when prompted for a password.

Authentication is not required for publicly accessible container packages.

### Pull the Published Image

```bash
docker pull ghcr.io/sageinmal/lbbw-bot:latest
```

### Run the Published Image

Example using Windows PowerShell:

```powershell
docker run -d `
  --name github-issue-bot-ghcr `
  -p 3000:3000 `
  --env-file .env `
  -e PRIVATE_KEY_PATH=/run/secrets/private-key.pem `
  -v "C:/path/to/private-key.pem:/run/secrets/private-key.pem:ro" `
  ghcr.io/sageinmal/lbbw-bot:latest
```

Using a published container image eliminates the need to install Node.js or build the application locally.

For controlled deployments, using a specific image digest instead of the mutable `latest` tag is recommended.

## CI/CD Pipeline

The project uses GitHub Actions to automate code quality checks, testing, container builds, security scanning, and container image publishing.

The workflow is defined in `.github/workflows/ci.yml`.

### Workflow Triggers

| Event              | Quality Checks | Docker Build | Smoke Tests | Security Scan | Publish Image |
| ------------------ | -------------- | ------------ | ----------- | ------------- | ------------- |
| Pull request       | Yes            | Yes          | Yes         | Yes           | No            |
| Push to `main`     | Yes            | Yes          | Yes         | Yes           | Yes           |
| Push of a `v*` tag | Yes            | Yes          | Yes         | Yes           | Yes           |

Concurrent workflow runs for the same Git reference are automatically canceled when a newer run is triggered.

### Pipeline Architecture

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

The quality job runs on an Ubuntu-based GitHub Actions runner using Node.js 24.

It performs the following steps:

1. Check out the repository.
2. Configure Node.js and npm caching.
3. Install dependencies using `npm ci`.
4. Validate code formatting using Prettier.
5. Perform static analysis using ESLint.
6. Validate TypeScript types.
7. Execute unit tests using Vitest.
8. Compile the application.
9. Audit production dependencies for high and critical vulnerabilities.

The Docker job is executed only if the quality job completes successfully.

### Job 2: Docker

The Docker job validates the containerized application and handles image publishing.

It performs the following steps:

1. Check out the repository.
2. Configure Docker Buildx.
3. Generate container image tags and metadata.
4. Build the Docker image and load it into the local Docker daemon.
5. Execute container smoke tests.
6. Scan the image for known vulnerabilities using Trivy.
7. Authenticate to GHCR for eligible publishing events.
8. Tag and publish the previously validated container image.

The container image is built only once. The same locally built image that passes the smoke tests and vulnerability scan is tagged and published without rebuilding it.

This ensures consistency between the validated and published image.

### Container Smoke Tests

The pipeline validates the runtime behavior of the container before publishing.

| Test                   | Expected Result                                               |
| ---------------------- | ------------------------------------------------------------- |
| Container startup      | Application starts successfully                               |
| HTTP availability      | `/ping` returns `PONG`                                        |
| Graceful shutdown      | Container exits with code `0` after receiving SIGTERM         |
| Missing webhook secret | Application refuses to start and returns a non-zero exit code |

A temporary RSA private key and test credentials are generated for the smoke tests.

Real GitHub App credentials are not required for these checks.

### Security Scanning

The pipeline implements two levels of vulnerability scanning.

#### npm Audit

```bash
npm audit --omit=dev --audit-level=high
```

The dependency audit checks production dependencies and fails when high or critical vulnerabilities are reported.

#### Trivy

Trivy scans the locally built container image for known vulnerabilities.

The configured policy is:

| Setting                        | Value    |
| ------------------------------ | -------- |
| Severity threshold             | CRITICAL |
| Ignore unfixed vulnerabilities | Yes      |
| Exit code on matching findings | 1        |

Critical vulnerabilities with available fixes prevent the pipeline from proceeding to image publishing.

These checks reduce security risks but do not guarantee that the application or container image is free of vulnerabilities.

### Container Image Publishing

Container images are published to GitHub Container Registry after the required quality checks, smoke tests, and vulnerability scans have passed.

Publishing is disabled for pull request events.

Authentication is performed using the automatically provided `GITHUB_TOKEN`, avoiding the need for a separately configured registry password.

### Pipeline Permissions

The workflow follows a least-privilege approach by defining read-only repository permissions at workflow level.

The Docker job receives additional package write permissions for publishing container images.

| Permission          | Quality Job | Docker Job |
| ------------------- | ----------- | ---------- |
| Repository contents | Read        | Read       |
| Packages            | Not granted | Write      |

### Build Optimization

The pipeline uses several mechanisms to reduce execution time and improve build efficiency:

- npm dependency caching.
- Docker layer caching through GitHub Actions.
- A single container build for testing, scanning, and publishing.
- Cancellation of outdated workflow runs.

Avoiding a second container build also reduces the risk of differences between the validated and published image.

### Continuous Delivery

The pipeline automatically produces and publishes container images after successful validation.

Deployment to a production environment is intentionally outside the scope of this project.

Published images can be deployed independently using Docker or another compatible container runtime.

## Security Considerations

Security is addressed at multiple levels, including application configuration, GitHub permissions, container execution, and the CI/CD pipeline.

### Webhook Validation

Incoming GitHub webhook requests are validated by Probot using the configured webhook secret.

In production mode, the application refuses to start if the webhook secret is:

- Missing.
- Empty or consists only of whitespace.
- Set to the insecure default value `development`, including surrounding whitespace.

This prevents the application from starting with a missing or known insecure webhook secret.

A strong and unique webhook secret must be configured for production deployments.

### Credential Management

- GitHub App credentials are provided through environment variables and private key files.
- Private keys and local environment files are excluded from version control.
- Sensitive files are excluded from the Docker build context.
- Private keys can be mounted into containers as read-only files.
- Temporary credentials are used for CI smoke tests.
- GHCR publishing uses the automatically provided `GITHUB_TOKEN`.

### Least Privilege

The GitHub App requests only the repository permissions required for its implemented functionality.

The CI workflow uses read-only repository permissions by default and grants package write access to the Docker job.

The container runs as an unprivileged user instead of root.

### Automated Pull Request Approvals

Automatic pull request approval is implemented as required by the assignment.

However, automated approval must not be interpreted as confirmation of code correctness, security, or compliance.

The bot explicitly states in its approval message that the approval does not represent a manual code review.

For production environments:

- Require independent human code reviews.
- Configure appropriate branch protection rules or repository rulesets.
- Require successful CI checks before merging.
- Ensure automated approvals cannot bypass mandatory human review requirements.

### Duplicate Event Handling

GitHub webhook events may be delivered more than once.

The application implements two complementary mechanisms to reduce duplicate processing:

1. Persistent HTML markers in GitHub comments and reviews identify previously completed actions.
2. An in-memory map prevents concurrent processing of the same operation within a single application instance.

The marker check also verifies that the corresponding comment or review was created by a bot account.

This approach avoids introducing an external database while providing protection against common duplicate delivery scenarios.

### Dependency and Container Security

Production dependencies are checked using npm Audit.

Container images are scanned using Trivy before publication.

These checks help identify known vulnerabilities but do not replace regular dependency maintenance, security reviews, or production monitoring.

### Supply Chain Security

The CI/CD pipeline implements the following supply chain security measures:

- GitHub Actions are pinned to full commit SHAs instead of mutable version tags.
- Action versions are documented alongside their pinned commit references.
- Application dependencies are installed using the committed lock file.
- Production dependencies are audited for known vulnerabilities.
- Container images are scanned before publication.
- The validated container image is published without rebuilding it.

These measures improve traceability, build consistency, and protection against supply chain risks.

## Known Limitations

The application intentionally focuses on the requirements of the assignment while keeping the architecture lightweight.

### Horizontal Scaling

Concurrent duplicate protection is implemented using an in-memory map.

This mechanism is limited to a single application process.

Multiple application instances processing the same event simultaneously could create duplicate comments or reviews.

For horizontally scaled deployments, a shared locking mechanism or persistent idempotency store would be required.

### Automated Approval Policy

The bot automatically approves eligible non-draft pull requests without analyzing their source code.

Configurable approval policies, author allowlists, and automated code reviews are not implemented.

### Marker-based Idempotency

Duplicate detection relies on markers stored in GitHub comments and reviews.

These markers remain available across application and container restarts as long as the corresponding GitHub content is preserved.

Removing or modifying these markers may affect duplicate detection.

The current implementation identifies bot-authored content but does not verify the exact identity of the bot that created the marker.

The combination of persistent markers and in-memory locking reduces duplicate processing but does not provide a strict exactly-once processing guarantee.

### GitHub API Availability

The application depends on the availability of the GitHub API and is subject to GitHub API rate limits.

API failures during pull request approval processing are logged and propagated, including HTTP 422 responses.

Failed webhook deliveries can be inspected and manually redelivered through GitHub.

The application does not implement a persistent retry queue or a custom automatic webhook redelivery mechanism.

Permanent API errors may require manual intervention before a redelivery can succeed.

### Health Monitoring

The `/ping` endpoint verifies that the application server is responding.

It does not verify:

- GitHub API connectivity.
- GitHub App credential validity.
- Successful webhook processing.
- Remaining API rate limits.

### Production Deployment

The project provides a containerized application and an automated delivery pipeline.

The following production infrastructure components are outside the current project scope:

- Container orchestration.
- Automated production deployment.
- High availability.
- Centralized monitoring and alerting.
- External secret management.
- Distributed event processing.

### Supply Chain Security

Additional supply chain hardening could include:

- Pinning Docker base images to specific digests.
- Generating a Software Bill of Materials (SBOM).
- Signing container images.
- Applying stricter vulnerability scanning policies.
- Regularly reviewing and updating pinned GitHub Action references.

The current container vulnerability policy blocks critical vulnerabilities with available fixes. High-severity vulnerabilities and vulnerabilities without available fixes do not block publication.

## Project Structure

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

### Directory Responsibilities

| Directory            | Responsibility                          |
| -------------------- | --------------------------------------- |
| `src/`               | Application source code                 |
| `src/handlers/`      | GitHub webhook event handlers           |
| `src/utils/`         | Shared utility functions                |
| `tests/handlers/`    | Unit tests for event handlers           |
| `tests/helpers/`     | Mock implementations and test utilities |
| `tests/utils/`       | Unit tests for shared utilities         |
| `.github/workflows/` | CI/CD workflow definitions              |

Generated files, installed dependencies, local configuration, and private keys are intentionally excluded from version control.
