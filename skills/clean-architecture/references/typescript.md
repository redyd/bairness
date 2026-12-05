# TypeScript / Node / Next.js

## Reference layout

```
src/
  domain/              student.ts, student-id.ts, errors.ts
  application/
    ports/             student-repository.ts, clock.ts
    use-cases/         register-student.ts
  infrastructure/      (outbound adapters)
    db/                prisma-student-repository.ts, mappers.ts
    http/              ...
  composition-root.ts  builds use cases with their adapters
app/                   (Next.js) inbound adapter: route handlers, server actions, server components
```

For Express or Fastify, replace `app/` with `src/interfaces/http/`. With `src/app/`, adjust the paths below.

Here `infrastructure/` holds the **outbound adapters**; the composition root is `composition-root.ts`.

## Conventions

- Ports as `interface`; use cases as a class or a factory function receiving its ports: `makeRegisterStudent({ students, clock })`.
- No Prisma, Drizzle or Zod types in `domain/`. Zod schemas validate input in the inbound adapter.
- Server actions and route handlers are thin: parse input, get the use case from the composition root, call it, map the result.
- Client components never import from `application/` or `infrastructure/`; they call server actions or API routes.
- Mark server-only modules with `import "server-only"` in `infrastructure/` and `composition-root.ts`.
- Domain errors as classes or a discriminated `Result` type; mapped to HTTP status in the adapter.

## Enforce with dependency-cruiser

```js
// .dependency-cruiser.cjs (excerpt)
forbidden: [
  { name: "domain-is-pure", from: { path: "^src/domain" },
    to: { path: "^(src/(application|infrastructure)|app)|node_modules" } },
  { name: "application-no-infra", from: { path: "^src/application" },
    to: { path: "^(src/infrastructure|app)" } },
  // inbound adapters get use cases from the composition root, never an outbound adapter directly
  { name: "inbound-not-to-outbound", from: { path: "^app" },
    to: { path: "^src/infrastructure" } },
]
```

`eslint-plugin-boundaries` is an alternative if the project prefers ESLint rules.
