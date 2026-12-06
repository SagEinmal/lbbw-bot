# Architecture

[Back to README](../README.en.md)

## Event-driven architecture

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

## Configuration and event handling

`config.ts` validates approval settings. `index.ts` passes the configuration to `createApp`, which injects it into the pull request handler. The handler processes `pull_request.opened` and `pull_request.ready_for_review`; it skips disabled approvals, missing authors, bots, drafts and disallowed author associations in trusted mode. Issue handlers remain independent. Commands must be the first token; bot comments and PR comments are ignored. `/status` uses the event snapshot.

## Idempotency

Persistent HTML markers identify completed actions in paginated GitHub comments and reviews. The marker check verifies bot authorship, and approval reviews must be approved. An in-memory map coordinates concurrent operations within one process. This reduces duplicates across redelivery and restarts but does not guarantee exactly-once execution. Run one instance; multiple instances require shared coordination. Markers can be removed and exact bot identity is not verified. Pagination costs grow with history.

## Message Generation

All user-facing messages are centralized in `src/messages.ts`.

The module provides five message-building functions:

| Function                   | Responsibility                  |
| -------------------------- | ------------------------------- |
| `buildIssueWelcomeMessage` | Automatic issue acknowledgment  |
| `buildHelpMessage`         | Available command documentation |
| `buildAckMessage`          | Comment acknowledgment          |
| `buildStatusMessage`       | Issue status representation     |
| `buildApprovalMessage`     | Automated pull request approval |

The message builders are pure functions without external side effects. They do not require a Probot instance, GitHub API access, or authentication credentials.

Event handlers remain responsible for event validation, business rules, idempotency, API communication, and logging.

Technical idempotency markers are managed separately from user-facing message content.

This separation improves maintainability, readability, and testability. Dedicated unit tests validate message content, formatting, optional data handling, and approval mode representation.
