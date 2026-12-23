---
id: staff-security-engineering-overview
title: Module 03 — Security Engineering
slug: /senior-staff/security-engineering/overview
track: senior-staff
prerequisites: []
minutes: 4
tags: []
---

# Module 03 — Security Engineering

## Security Mindset

Don't think "how do I add security?" — think "how will this be attacked?"

For every feature: who is the adversary, what do they want, what's their path in?

## OWASP Top 10 as a Framework

| # | Vulnerability | In Plain English |
|---|---------------|-----------------|
| A01 | Broken Access Control | User accesses data or actions they shouldn't |
| A02 | Cryptographic Failures | Sensitive data exposed (bad encryption, plaintext storage) |
| A03 | Injection | Untrusted input executed as code (SQL, command, LDAP) |
| A04 | Insecure Design | Architecture has security flaws baked in |
| A05 | Security Misconfiguration | Default creds, exposed admin panels, verbose errors |
| A06 | Vulnerable Components | Using libraries with known CVEs |
| A07 | Auth Failures | Weak passwords, broken session management |
| A08 | Software Integrity | Unverified dependencies, CI/CD pipeline compromise |
| A09 | Logging Failures | Can't detect or investigate incidents |
| A10 | SSRF | Server fetches attacker-controlled URLs |

## Injection Defense

**SQL injection:**
```java
// WRONG
String query = "SELECT * FROM users WHERE id = " + userInput;

// RIGHT — parameterized query
PreparedStatement stmt = conn.prepareStatement("SELECT * FROM users WHERE id = ?");
stmt.setString(1, userInput);
```

**Command injection:**
```java
// WRONG
Runtime.getRuntime().exec("convert " + filename);

// RIGHT — pass args as array, never build shell string from user input
ProcessBuilder pb = new ProcessBuilder("convert", filename);
pb.start();
```

**Rule:** never concatenate user input into queries, commands, or eval.

## Auth Patterns

**JWT (JSON Web Token):**
- Stateless — server doesn't store session
- Signed with secret or private key — tampering detected
- Expiry (exp) claim — short-lived (15min access + 24h refresh)
- Tradeoff: can't revoke individual tokens without a denylist

**OAuth2 / OIDC:**
- Delegate auth to identity provider (Google, Okta, Entra ID)
- Authorization Code flow for web apps (server-side token exchange)
- PKCE for SPAs and mobile (no client secret)
- Never use Implicit flow (deprecated)

**API Keys:**
- Simple, good for service-to-service
- Hash them before storing (treat like passwords)
- Scope them — a key for read operations shouldn't allow writes
- Rotate them — build rotation into your process from day 1

## Threat Modeling

A structured way to find security issues before they're exploited.

**STRIDE model:**
| Threat | Description | Example |
|--------|-------------|---------|
| Spoofing | Pretending to be someone else | Forged JWT |
| Tampering | Modifying data | Changing order total in transit |
| Repudiation | Denying an action | No audit log of who deleted the record |
| Information Disclosure | Data leak | Error message exposes DB schema |
| Denial of Service | Making system unavailable | Expensive unauthenticated endpoint |
| Elevation of Privilege | Getting more access than authorized | IDOR vulnerability |

**Simple process:**
1. Draw the system (components, data flows, trust boundaries)
2. For each data flow: what STRIDE threats apply?
3. For each threat: is there a mitigation? is it implemented?

## Secure Defaults

- **Principle of least privilege:** services and users get minimum permissions needed
- **Defense in depth:** multiple independent controls, not one big wall
- **Fail secure:** when something breaks, fail closed (deny) not open (allow)
- **Never trust input:** validate at every system boundary
- **Secrets management:** no secrets in code, no secrets in env vars in plaintext — use Vault, AWS Secrets Manager, etc.

## Common Enterprise Concerns

- **SAML/OIDC SSO:** enterprises use a central IdP (Okta, Entra ID) — understand the SAML assertion flow
- **Data isolation in multi-tenant systems:** row-level security, tenant ID on every query
- **Audit logs:** in regulated industries, immutable logs of every data access are mandatory
