---
name: clean-architecture
description: Enforces hexagonal / clean architecture (layers, inward dependencies, ports and adapters, separation of concerns) when designing, adding or refactoring application code in Java/Spring Boot, C#/.NET, TypeScript (Node, Next.js server side) or Python. Use when creating a feature, module, service, endpoint, use case, repository or adapter, or when deciding where a piece of code belongs. Not for pure UI component work.
---

# Clean architecture

Hexagonal architecture (ports and adapters) organised in clean architecture layers. The goal: business rules that do not depend on frameworks, databases or the UI, and that can be tested in isolation.

## Layers and the dependency rule

From the center outward:

1. **Domain**: entities, value objects, domain services, domain errors. Plain language only: no framework, no I/O, no ORM or serialization annotations.
2. **Application**: one use case per user intention, plus the **ports** (interfaces) the use cases need.
   - Inbound ports: the use case contracts called by the outside world.
   - Outbound ports: what the use case needs from the outside (repository, mail sender, clock, id generator).
3. **Adapters**: implement or call the ports.
   - Inbound: HTTP controllers, server actions, CLI, message consumers.
   - Outbound: database repositories, HTTP clients, queues, file storage.
4. **Infrastructure / composition root**: framework configuration, dependency injection wiring, entry point.

Dependencies only point inward: adapters → application → domain.

Forbidden:
- domain importing anything from application, adapters or a framework;
- application importing adapters, ORM types or framework types;
- an adapter calling another adapter directly (go through a use case).

## Before writing code

1. **Detect the existing structure.** If the project already follows a variant (folder names, naming conventions, one project per layer), follow it. Only use the reference layout when there is no structure yet.
2. **Place each piece in a layer.** When the placement is not obvious, state it in one line before writing the code.
3. **Read the stack reference** for folder layout, conventions and how to enforce the rules automatically:
   - Java / Spring Boot: `references/java-spring.md`
   - C# / .NET: `references/dotnet.md`
   - TypeScript / Node / Next.js: `references/typescript.md`
   - Python: `references/python.md`

## Rules

- **Use cases** have one public entry point and are named after the intention: `RegisterStudent`, not `StudentService`.
- **Ports belong to the application layer** and are named after the need, not the technology: `StudentRepository`, `NotificationSender`, never `PostgresStudentDao`.
- **Domain models are not persistence models.** ORM entities live in the outbound adapter, which maps them to and from domain objects.
- **DTOs at the edges.** Controllers receive and return DTOs, never domain entities.
- **Validation is split:** input format is checked in the inbound adapter; business invariants are enforced by the domain (constructors or factories refuse invalid state).
- **Errors:** the domain raises domain errors; inbound adapters translate them (HTTP status, CLI exit code).
- **Framework annotations** only in adapters and infrastructure.
- **No hidden dependencies** in domain or application: time, randomness, environment variables and config go through ports or constructor parameters.
- **Wiring happens in the composition root only.** No service locator, no `new` of an adapter inside a use case.

## Pragmatic exceptions

- Pure CRUD modules with no business rule may skip the domain model and map directly, if the project already does so. Say it explicitly.
- Scripts, prototypes and one-off tools: do not scaffold layers. Ask if unsure whether the code is throwaway.

## Checklist before finishing

- [ ] Domain has no import from a framework, ORM or adapter
- [ ] Each use case can be tested with in-memory fakes of its ports
- [ ] Controllers and server actions only parse input, call one use case, map the output
- [ ] No adapter imports another adapter
- [ ] Every new file sits in the layer matching its responsibility
- [ ] If the project has an architecture test (ArchUnit, NetArchTest, dependency-cruiser, import-linter), it passes

## Precedence

These rules take precedence over generic minimal-code guidance (such as ponytail).
Ports, adapters, DTO mapping and the tests this skill requires are part of the task's scope,
not "for later" code. Keep being minimal *inside* each layer.

## Related skills

- `tdd`: how to write the tests for domain and use cases.
- `ui-composition`: rules for the React UI layer.
