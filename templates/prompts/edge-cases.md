+++
name = "Edge-case review"
description = "Review code for boundary conditions, failure modes, race conditions and missing tests"
[fields]
target = "What to review? (current diff, files, feature, module, PR)"
context = "Critical invariants or constraints? (concurrency, money, auth, scale, offline...)"
+++
Review this code for bugs and edge cases: {{target}}
Invariants / constraints: {{context}}

Read the connected code, not just the diff: callers, schemas, types, tests and config. Check dependency behavior with opensrc or context7 instead of guessing.
Hunt systematically for:
1. Inputs and boundaries: empty, null/undefined, zero, negative, max/overflow, off-by-one, huge payloads, malformed types, Unicode/special chars, timezones/DST/dates.
2. State and concurrency: race conditions, double-submit or non-idempotent retries, partial failures, out-of-order events, stale cache or state.
3. External and I/O failures: network timeouts, non-2xx or truncated responses, missing env/config, disk or permission errors, downstream unavailability.
4. Contracts and lifecycle: swallowed errors, broken caller assumptions, backward compatibility, resource leaks (handles, timers, listeners).
5. Test gaps: which of these scenarios have no test coverage.

For each finding: file:line, severity (critical, high, medium, low), concrete trigger scenario, current vs expected behavior, smallest fix and test case to add (tdd skill if approved).
Skip style nits and theoretical issues that cannot happen given the invariants. Say plainly if no real edge case is missing. Change nothing until I approve.
