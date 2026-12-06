# Setup

[Back to README](../README.en.md)

Windows and PowerShell are the primary local environment. Node.js 24 and npm are required for local development; Docker is sufficient for the published image.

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
| `AUTO_APPROVE`      | No          | `true`  | Enable automatic approvals                |
| `APPROVE_MODE`      | No          | `all`   | `all` or `trusted`                        |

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
AUTO_APPROVE=true
APPROVE_MODE=all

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
6. Verify the configured approval policy using a fresh PR for each mode.

### Build and Run

To compile and run the application without development watch mode:

```bash
npm run build
npm start
```

The compiled JavaScript files are generated in the `dist/` directory.

### Approval policy

Both settings are validated at startup even when approvals are disabled. Values are trimmed and case-normalized; empty or unsupported values are rejected. Trusted mode accepts OWNER, MEMBER and COLLABORATOR only. Disable approvals in production unless explicitly required.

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

### Host and container paths

The path in `.env` is used directly for native execution. With Docker, the bind mount uses the actual host path and `-e PRIVATE_KEY_PATH=/run/secrets/private-key.pem` overrides the path inside the container. Ensure the non-root user can read the mounted file. Docker Compose is a proposed simplification, not a verified setup.
