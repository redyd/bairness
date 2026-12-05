---
name: tdd
description: Test-driven development workflow. Use when implementing or changing business logic (domain rules, use cases, calculations, validations) or fixing a bug, in Java, C#, TypeScript or Python. Strict red-green-refactor for domain, use cases and bug fixes; tests delivered with the change for adapters and UI.
---

# Test-driven development

## Scope

| Code | Rule |
|---|---|
| Domain, use cases, business calculations and validations | **Strict TDD**: failing test first |
| Bug fix, any layer | **Strict TDD**: reproduce the bug with a failing test first |
| Adapters (repositories, controllers, HTTP clients) | Tests required, may be written right after the code |
| UI components, wiring, configuration | Tests when behaviour is non-trivial |
| Throwaway scripts, prototypes | No tests required |

## The cycle

1. **Red**: write one test for the next smallest behaviour. Run it. Check it fails **for the expected reason** (assertion fails, or the missing symbol), not because of a typo or broken setup.
2. **Green**: write the minimum production code to make it pass. No extra feature, no anticipated case.
3. **Refactor**: clean up production code and tests while everything stays green. Run the whole relevant suite.

Repeat for the next behaviour. In strict scope, never write production code without a failing test that asks for it.

## Rules

- **Actually run the tests.** Never claim a test passes or fails without running it. If tests cannot be run in this environment, say so explicitly.
- **Test behaviour through the public API**: use case entry point, entity methods. Never test private methods.
- **One behaviour per test**, Arrange / Act / Assert. Follow the project's naming style; otherwise `should_<expected>_when_<condition>`.
- **Use cases are tested with in-memory fakes of their ports** (an `InMemoryStudentRepository`), not with a mock for everything. Use mocks only to verify an outbound interaction (a notification was sent).
- **Do not mock domain objects. Do not mock what you do not own**: wrap the library behind a port and fake the port.
- **Do not change a test to make it pass** unless the test itself is wrong; then say why.
- **Use the test framework already in the project.** Do not add a new one.
- **Deterministic tests**: inject clock, randomness and ids through ports; no real network in unit tests.

## Default tools per stack (when nothing is set up yet)

- **Java**: JUnit 5, AssertJ, Mockito; Testcontainers for persistence adapters; Spring `@WebMvcTest` for controllers.
- **C#**: xUnit, NSubstitute; `WebApplicationFactory` for the API; Testcontainers for .NET for persistence. FluentAssertions 8+ needs a commercial licence, so do not add it unless the project already uses it.
- **TypeScript**: Vitest (Jest if already present), Testing Library for components, MSW for HTTP.
- **Python**: pytest with fixtures; fakes as plain classes satisfying the port `Protocol`.

## Where tests go

Mirror the architecture: domain tests have no framework setup at all, use case tests only use fakes, adapter tests are integration tests against the real technology (database container, test HTTP server).

## Precedence

These rules take precedence over generic minimal-code guidance (such as ponytail).
The tests required by the scope table are part of the task's scope, not optional extras.
Keep the code that makes each test pass minimal.

## Related skills

- `clean-architecture`: layers and ports that make this testing style possible.
