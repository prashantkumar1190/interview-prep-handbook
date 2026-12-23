---
id: cert-claude-overview
title: Claude Certifications
slug: /certifications/claude/overview
track: certifications
prerequisites: []
minutes: 2
tags: []
---

# Claude Certifications

## Overview

Four certifications across two tracks — Architect and Developer — each with a Foundations and Professional tier.

| Cert | Code | Focus | Cost | Format |
|------|------|--------|------|--------|
| Architect – Foundations | CCAR-F | Scoping solutions, agentic architecture, MCP, Claude Code | ~$125 | 120 min · 720/1000 |
| Architect – Professional | CCAR-P | Enterprise design, multi-agent orchestration, deployment surfaces, lifecycle governance | ~$175 | 120 min · 720/1000 |
| Developer – Foundations | CCDV-F | API integration, structured outputs, tool calling, MCP servers, basic evals | ~$125 | 120 min · 720/1000 |
| Developer – Professional | CCDV-P | Claude at scale, CI/CD eval gates, observability, incident response, coding agent fleets | ~$175 | 120 min · 720/1000 |

## Recommended Order

```
CCDV-F → CCAR-F → CCDV-P → CCAR-P
```

Developer Foundations first — you need hands-on API knowledge before the architecture concepts land properly.

## Modules

- [CCAR-F — Architect Foundations](ccar-f/README.md)
- [CCAR-P — Architect Professional](ccar-p/README.md)
- [CCDV-F — Developer Foundations](ccdv-f/README.md)
- [CCDV-P — Developer Professional](ccdv-p/README.md)

## Cross-Reference with Other Tracks

These certifications overlap heavily with [AI Engineering](../../ai-engineering/README.md):
- `06-provider-abstraction/` → CCAR-F, CCAR-P (deployment surfaces)
- `03-agents-tool-use/` → CCAR-F, CCAR-P (agentic architecture)
- `04-evals/` → CCDV-F, CCDV-P (evals and CI/CD gates)
- `09-enterprise-ai/` → CCAR-P, CCDV-P (scale, governance, observability)
