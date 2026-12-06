# Operations

[Back to README](../README.en.md)

Run exactly one bot instance. Do not scale horizontally without shared idempotency coordination. `/ping` is not a readiness check for GitHub API access.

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

| Test                           | Expected Result                                                 |
| ------------------------------ | --------------------------------------------------------------- |
| Container startup              | Application starts successfully                                 |
| HTTP availability              | `/ping` returns `PONG`                                          |
| Graceful shutdown              | Container exits with code `0` after receiving SIGTERM           |
| Missing webhook secret         | Exit code 1 and expected validation error                       |
| Invalid approval configuration | Exit code 1 and expected validation error (four negative cases) |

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

For production environments, set `AUTO_APPROVE=false` unless explicitly required. Trusted author association is not a substitute for independent review. Disabling approvals does not revoke previous reviews.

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

## Running Tests and Coverage

Run the unit test suite:

```powershell
npm test
```

Run the unit tests with coverage measurement and threshold enforcement:

```powershell
npm run test:coverage
```

Open the generated HTML coverage report:

```powershell
Start-Process .\coverage\index.html
```

Coverage reports are generated locally in the `coverage/` directory and are not committed to the repository.

The CI pipeline enforces the configured minimum coverage thresholds before building and publishing a container image.

## Troubleshooting and redelivery

Use `docker ps`, `docker logs --tail 100 github-issue-bot` and `/ping` to check availability. For failed webhook deliveries, open GitHub App settings, Advanced, Recent Deliveries; inspect the response, correct the underlying issue and redeliver manually. GitHub does not automatically redeliver failed webhooks. API errors including HTTP 422 are logged and propagated; no persistent retry queue is implemented. Avoid sharing logs containing secrets or private proxy URLs. Stop with `docker stop --timeout 10 github-issue-bot`.

Package visibility has been changed to public by the maintainer; anonymous pull verification remains pending. The new configuration smoke tests have passed manually but their GitHub Actions execution remains to be verified.
