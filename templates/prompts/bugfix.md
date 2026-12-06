+++
name = "Bug fix"
description = "Reproduce, find the root cause, fix it once, add a regression test"
[fields]
symptom = "What goes wrong? (error message, wrong output, steps)"
expected = "What should happen instead?"
where = "Where does it show up? (page, command, endpoint, log, environment)"
+++
Fix this bug.

Symptom: {{symptom}}
Expected: {{expected}}
Where: {{where}}

1. Reproduce it first: a failing test, a command or a browser session (agent-browser). If you cannot reproduce it, stop and tell me what you tried.
2. Find the root cause, not the place it shows up. Grep every caller of the code you suspect; check the dependency's real behavior (opensrc, context7) if the bug may come from it.
3. Fix it once, in the shared code, with the smallest change. No unrelated refactor.
4. Add a regression test that fails before the fix and passes after (tdd skill).
5. Run the related tests and the type check.

Report: the root cause in two sentences, the fix (files), the test, and any other place the same bug pattern exists.
