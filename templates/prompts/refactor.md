+++
name = "Refactor"
description = "Restructure code without changing behavior, guarded by tests"
[fields]
target = "What to refactor? (file, module, function)"
goal = "Why? (readability, split a god class, remove duplication, prepare a feature...)"
+++
Refactor {{target}}.
Goal: {{goal}}

Rules: behavior does not change. Public APIs do not change unless I agree.
1. Read the code and its callers. Check the existing tests cover the behavior; if not, add characterization tests first and run them.
2. Propose the target structure in a few lines (clean-architecture skill for layer boundaries). Prefer deleting and merging over adding layers.
3. Refactor in small steps, running the tests after each.
4. End with the tests and type check green.

Report: before and after structure, lines added and removed, and anything you left as is on purpose.
