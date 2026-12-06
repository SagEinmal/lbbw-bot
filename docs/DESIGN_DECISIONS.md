# Design decisions and limitations

[Back to README](../README.en.md)

## Decisions

| Decision                                       | Rationale and trade-off                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript and Probot                          | Static typing and established webhook handling reduce custom infrastructure.                                                                |
| German bot messages, English logs              | German main language; technical logs remain consistent with tooling.                                                                        |
| Three explicit commands                        | Predictable behavior without natural-language interpretation; commands must begin the comment.                                              |
| Central configuration and dependency injection | Fail fast on invalid settings and test approval behavior independently.                                                                     |
| Default approval policy `true/all`             | Preserves assignment behavior; production should disable approvals. Trusted mode narrows eligibility but cannot establish code correctness. |
| Persistent markers and in-memory locking       | Avoids an external database; requires a single instance and cannot guarantee exactly-once execution.                                        |
| Multi-stage, non-root Docker image             | Reduces runtime dependencies and privileges.                                                                                                |
| One build per CI run                           | Tests and scans the image that is subsequently published.                                                                                   |
| Trivy CRITICAL with available fixes            | Defined release gate; HIGH and unfixed vulnerabilities are not blocked.                                                                     |
| Windows-first local setup                      | Limits validation effort to the interview environment while retaining a portable architecture.                                              |

## Platform independence

Windows and PowerShell are the primary local development and testing environment. TypeScript, Node.js, Probot, a Linux-based container, Ubuntu CI and consistent LF line endings support portability. Linux and macOS host setup have not been explicitly validated. Bash/Zsh examples, Docker Compose and native ARM64 images are possible extensions; multi-architecture builds are not currently implemented.

## Operational boundaries

- Run one replica. Shared locks or a persistent idempotency store would be needed for horizontal scaling.
- Automated approvals do not analyze code. Require independent human reviews and CI checks; verify repository rules prevent automated approvals from satisfying human-review requirements. Branch protection has not been verified.
- Marker removal and other bot accounts using the same marker can affect duplicate detection.
- GitHub API availability and rate limits affect processing; no persistent retry queue is provided.
- `/ping` measures server availability, not credentials, GitHub connectivity or event processing success.
- Production orchestration, high availability, centralized monitoring, alerting and external secret management are outside the current scope.
- Base-image digest pinning, SBOMs, signing, stricter scan policies and regular dependency maintenance are possible future improvements.
- Unit tests mock GitHub interactions. Manual live tests cover all three approval modes, but external-author rejection has only been unit-tested. A signed end-to-end webhook integration test in CI remains a future improvement.

## Centralized Message Generation

**Decision:** Separate user-facing message generation from event-handling logic.

**Rationale:** Centralized message builders reduce handler complexity and allow message content to be tested independently of GitHub API interactions.

**Implementation:** Pure, typed TypeScript functions in `src/messages.ts`, with dedicated unit tests.

**Alternatives considered:**

- Inline message templates within event handlers.
- External template engines.
- Internationalization frameworks.

**Trade-offs:** A separate module introduces a small additional abstraction but improves separation of concerns and maintainability.

A template engine or internationalization framework would introduce unnecessary complexity for the current number of messages.

**Future improvements:** Introduce configurable languages or external message templates if multilingual support becomes a requirement.

## Branch Protection and Merge Policy

**Decision:** Protect the main branch through a pull request workflow and mandatory CI status checks.

**Implementation:**

- Pull requests are required before merging into the main branch.
- Both CI jobs must complete successfully.
- Branches must be up to date before merging.
- Review conversations must be resolved.
- Force pushes and branch deletion are disabled.

**Rationale:** Changes should pass automated quality and security checks before integration into the main branch.

**Trade-offs:** Mandatory review approvals are intentionally disabled because this project is developed and maintained by a single developer. Administrative bypass remains available.

Automated bot approvals are a functional requirement of the assignment and must not be interpreted as independent human code reviews.

**Production recommendation:** Require independent human code reviews, restrict administrative bypass permissions, and disable automatic bot approvals unless explicitly justified by the operational requirements.

## Container Deployment and Future Orchestration

**Decision:** Use a standalone Docker container for the current implementation instead of introducing Docker Compose or a container orchestration platform.

**Rationale:**

- The application consists of a single service.
- No additional infrastructure components are required.
- The existing Docker deployment fulfills the assignment requirements.
- Container startup, health checks, and graceful shutdown have already been validated.
- Additional deployment complexity should remain proportional to the project scope.

**Trade-offs:** Environment variables, volume mounts, and port mappings must be provided explicitly when starting the container.

**Future improvements:**

- Introduce Docker Compose to simplify deployment and configuration management.
- Provide platform-independent deployment instructions for Windows, Linux, and macOS.
- Integrate additional services if required.
- Consider Kubernetes for more advanced deployment scenarios.
- Introduce distributed idempotency before supporting multiple application replicas.

Docker Compose and Kubernetes are intentionally outside the scope of the current implementation.
