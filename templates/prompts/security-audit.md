+++
name = "Security audit"
description = "Find exploitable vulnerabilities in a scope, ranked, with fixes"
[fields]
scope = "What to audit? (folder, feature, endpoint, or 'whole repo')"
context = "Anything sensitive to know? (auth model, payments, PII, public API...)"
+++
Run a security audit with the security-audit skill.

Scope: {{scope}}
Context: {{context}}

1. Map the scope first: entry points (routes, CLI args, file and network input, webhooks), trust boundaries, auth and session handling, secrets, data stores.
2. Look for issues an attacker can actually reach: injection (SQL, shell, path, template), broken auth or access control (IDOR, missing checks), SSRF, unsafe deserialization, XSS/CSRF, secrets in code or logs, weak crypto, vulnerable or unpinned dependencies, insecure defaults.
3. Check library behavior against the real source or docs (opensrc, context7) when a finding depends on it. Do not guess.
4. Prove each finding: the input, the path through the code (file:line), and the impact. Drop anything you cannot trace end to end, or mark it "unconfirmed".

Output: a table ranked by severity (critical, high, medium, low) with file:line, impact, and the smallest fix. Then the top 3 fixes to do first.
Change nothing until I approve the list.
