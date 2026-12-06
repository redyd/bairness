+++
name = "Code review"
description = "Review a change for bugs, security, load and needless code"
[fields]
target = "What to review? (current diff, a branch, a PR number, a commit)"
focus = "Anything to look at closely? (a risky part, performance, security...)"
+++
Review this change: {{target}}
Focus: {{focus}}

Read the connected code, not just the diff: callers, the tests, the config it depends on.
Look for, in this order:
1. Correctness bugs: wrong logic, edge cases (empty, null, concurrent, large input), broken callers.
2. Security: input reaching a dangerous sink, missing auth checks, secrets.
3. What breaks under real load: N+1 queries, unbounded loops or memory, missing timeouts.
4. Risky code without tests.
5. Code that does not need to exist: duplicates a helper, abstraction for one caller, dead options.

For each finding: file:line, what goes wrong with a concrete scenario, and the fix. Rank by severity.
Skip style nits a formatter would catch. Say plainly if the change is fine. Change nothing.
