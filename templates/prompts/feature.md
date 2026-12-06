+++
name = "New feature"
description = "Plan, then build a feature with tests, in the codebase's own style"
[fields]
feature = "What should the feature do? (the user-visible behavior)"
acceptance = "How do we know it is done? (acceptance criteria, edge cases)"
constraints = "Constraints? (files to touch or avoid, deadline, no new dependency...)"
+++
Build this feature.

Feature: {{feature}}
Done when: {{acceptance}}
Constraints: {{constraints}}

Before writing code:
1. Read the code the feature touches and list every place it must reach: callers, routes, types, config, tests, docs.
2. Reuse what exists (helpers, components, services, patterns) before adding anything. Check current library APIs with context7 instead of relying on memory.
3. Give me a short plan: files to change, the approach, and what you will NOT build. Wait for my go if the plan changes a public API, the data model or a dependency.

While building:
- Keep the existing architecture and conventions (clean-architecture skill for where code belongs).
- Domain logic and validation: test first (tdd skill). Adapters and UI: tests delivered with the change.
- UI work: compose the project's components (ui-composition, shadcn), and check the result in a real browser with agent-browser.

Finish with: what changed (files), how you verified it (commands and results), and what you skipped or did not check.
