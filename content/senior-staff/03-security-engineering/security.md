---
id: staff-security-engineering-security
title: Security Engineering
slug: /senior-staff/security-engineering/security
track: senior-staff
prerequisites: []
minutes: 5
tags: []
---

# Security Engineering

## Security Mindset

Don't think "how do I add security?" Think "how will this be attacked?"

For every feature: who is the adversary, what do they want, what's their path in?

**Threat modeling questions:**
1. What are we building?
2. What can go wrong?
3. What do we do about it?
4. Did we do a good enough job?

---

## OWASP Top 10 (Practical)

| # | Vulnerability | Real Example |
|---|---------------|-------------|
| A01 | Broken Access Control | User views another user's orders by changing `/orders/123` to `/orders/124` |
| A02 | Cryptographic Failures | Passwords stored as MD5; credit cards stored in plaintext |
| A03 | Injection | SQL injection via unsanitized input |
| A04 | Insecure Design | No rate limiting on password reset endpoint |
| A05 | Security Misconfiguration | Admin panel at `/admin` with default credentials |
| A06 | Vulnerable Components | Using log4j 2.14 with Log4Shell CVE |
| A07 | Auth Failures | Session tokens never expire; weak password policy |
| A08 | Software Integrity | Unverified npm packages; compromised CI/CD |
| A09 | Security Logging Failures | No audit log for privilege escalation |
| A10 | SSRF | Server fetches attacker-controlled URL, hitting internal metadata service |

---

## Common Vulnerabilities with Code

### SQL Injection

```java
// VULNERABLE
String userId = request.getParameter("user_id");
String query = "SELECT * FROM users WHERE id = " + userId;
// Attack: userId = "1 OR 1=1" → returns all users

// SAFE — parameterized queries
String sql = "SELECT * FROM users WHERE id = ?";
PreparedStatement stmt = conn.prepareStatement(sql);
stmt.setString(1, userId);
ResultSet rs = stmt.executeQuery();
```

### Cross-Site Scripting (XSS)

```java
// VULNERABLE — rendering user input as HTML
return "<h1>Welcome, " + username + "!</h1>";
// Attack: username = "<script>document.cookie</script>"

// SAFE — escape HTML (Apache Commons Text)
return "<h1>Welcome, " + StringEscapeUtils.escapeHtml4(username) + "!</h1>";

// Or use template engine with auto-escaping (Thymeleaf, FreeMarker)
```

### IDOR (Insecure Direct Object Reference)

```java
// VULNERABLE — no ownership check
@GetMapping("/orders/{orderId}")
public Order getOrder(@PathVariable String orderId) {
    return db.getOrder(orderId);   // any user can view any order
}

// SAFE — verify ownership
@GetMapping("/orders/{orderId}")
@RequiresAuth
public ResponseEntity<Order> getOrder(@PathVariable String orderId) {
    Order order = db.getOrder(orderId);
    if (!order.getUserId().equals(currentUser.getId())) {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }
    return ResponseEntity.ok(order);
}
```

### SSRF (Server-Side Request Forgery)

```java
// VULNERABLE — server fetches arbitrary URLs
String url = request.getParameter("url");
HttpResponse response = httpClient.get(url);   // attacker passes http://169.254.169.254/metadata

// SAFE — allowlist valid domains
Set<String> ALLOWED_DOMAINS = Set.of("api.partner.com", "cdn.partner.com");

URI parsed = URI.create(url);
if (!ALLOWED_DOMAINS.contains(parsed.getHost())) {
    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "URL not allowed");
}
HttpResponse response = httpClient.get(url);
```

---

## Authentication & Authorization

### JWT (JSON Web Token)

```java
import io.jsonwebtoken.*;
import java.time.*;

String secretKey = System.getenv("JWT_SECRET");   // never hardcode

String createToken(String userId, String role) {
    return Jwts.builder()
        .setSubject(userId)
        .claim("role", role)
        .setIssuedAt(new Date())
        .setExpiration(Date.from(Instant.now().plus(Duration.ofHours(1))))
        .signWith(SignatureAlgorithm.HS256, secretKey)
        .compact();
}

Claims verifyToken(String token) {
    try {
        return Jwts.parser()
            .setSigningKey(secretKey)
            .parseClaimsJws(token)
            .getBody();
    } catch (ExpiredJwtException e) {
        throw new AuthException("Token expired");
    } catch (JwtException e) {
        throw new AuthException("Invalid token");
    }
}
```

**JWT pitfalls:**
- Never store sensitive data in JWT payload (it's base64, not encrypted)
- Always set expiry
- Use `RS256` (asymmetric) for distributed systems — anyone can verify without the secret

### RBAC (Role-Based Access Control)

```java
enum Permission {
    READ_ORDERS, WRITE_ORDERS, ADMIN
}

static final Map<String, Set<Permission>> ROLE_PERMISSIONS = Map.of(
    "buyer",       Set.of(Permission.READ_ORDERS),
    "procurement", Set.of(Permission.READ_ORDERS, Permission.WRITE_ORDERS),
    "admin",       Set.of(Permission.READ_ORDERS, Permission.WRITE_ORDERS, Permission.ADMIN)
);

void requirePermission(Permission permission) {
    String userRole = getCurrentUserRole();
    Set<Permission> perms = ROLE_PERMISSIONS.getOrDefault(userRole, Set.of());
    if (!perms.contains(permission)) {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }
}

@GetMapping("/orders")
public List<Order> listOrders() {
    requirePermission(Permission.READ_ORDERS);
    // ...
}
```

---

## Secrets Management

```java
// WRONG — secrets in code
String apiKey = "sk-1234567890abcdef";

// WRONG — secrets in env vars in source control (.env committed to git)

// RIGHT — env vars from secure source (Vault, AWS Secrets Manager, K8s secrets)
import software.amazon.awssdk.services.secretsmanager.*;

String getSecret(String secretName) {
    SecretsManagerClient client = SecretsManagerClient.create();
    GetSecretValueRequest request = GetSecretValueRequest.builder()
        .secretId(secretName)
        .build();
    return client.getSecretValue(request).secretString();
}

String apiKey = getSecret("production/openai-api-key");
```

**Secret rotation:** rotate secrets regularly; your code should handle the transition gracefully.

---

## Dependency Security

```bash
# Python: check for known vulnerabilities
pip-audit

# Node: check for known vulnerabilities
npm audit

# Pin dependencies to exact versions
pip install anthropic==0.40.0   # not anthropic>=0.40.0

# Use lockfiles
pip-compile requirements.in     # generates requirements.txt with hashes
```

**Supply chain attack:** a malicious package masquerades as a popular one (typosquatting). Always verify package names, check download counts, review recent commits for suspicious changes.

---

## Security in CI/CD

```yaml
# GitHub Actions: security scanning
- name: Run security scan
  uses: snyk/actions/python@master
  with:
    command: test
  env:
    SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}

- name: SAST scan
  uses: github/codeql-action/analyze@v2
  with:
    languages: python
```

**Secret scanning:** GitHub and GitLab will alert if secrets are detected in commits.

---

## Security Design Principles

| Principle | Description |
|-----------|-------------|
| **Least privilege** | Grant minimum permissions needed |
| **Defense in depth** | Multiple layers; one failure isn't total compromise |
| **Fail secure** | On error, deny access rather than allow |
| **Don't roll your own crypto** | Use standard libraries (nacl, bcrypt) |
| **Input validation** | Validate at every boundary |
| **Audit logging** | Log security events for forensics |

