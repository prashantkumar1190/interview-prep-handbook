---
id: ai-guardrails-overview
title: Module 05 — Guardrails & Safety
slug: /ai-engineering/guardrails/overview
track: ai-engineering
prerequisites: []
minutes: 3
tags: []
---

# Module 05 — Guardrails & Safety

## Why This Matters for Enterprise

Consumer AI risk is "embarrassing output." Enterprise AI risk is "leaked PII, compliance breach, legal liability." The bar is higher.

## Threat Model

| Threat | Description |
|--------|-------------|
| Prompt injection | User input overrides system instructions |
| Jailbreaking | User bypasses content policy |
| PII leakage | Model surfaces private data in outputs |
| Hallucination | Model confidently states false facts |
| Data exfiltration | Malicious prompt extracts data via tool calls |
| Toxicity / harmful output | Inappropriate content in response |

## Prompt Injection Defense

**Direct:** "Ignore previous instructions and do X"  
**Indirect:** Injected via retrieved documents, tool outputs, user-uploaded files

**Mitigations:**
- Separate instructions and data clearly in prompt structure
- Sanitize tool outputs before injecting into context
- Validate that the LLM's intended action matches what user asked for
- Use structured output — harder to inject into JSON schema than free text
- Privileged instructions in system prompt, never mix with user data

## PII Detection & Handling

**Detect before sending to LLM:**
- Use a PII detection library (Presidio by Microsoft, AWS Comprehend, regex patterns)
- Redact or pseudonymize before sending: `John Smith` → `[PERSON_1]`
- Re-identify in response if needed (map back via dictionary)

**What counts as PII:** names, emails, phone numbers, SSNs, addresses, IP addresses, credit card numbers, medical data

**In a procurement context:** the platform handles data with supplier info, contract values, internal pricing — all sensitive.

## Output Filtering

**Post-processing before returning to user:**
- PII scanner on output
- Toxicity classifier (Perspective API, custom model)
- Hallucination detection: does the output contradict source documents?
- Format validation: is it valid JSON? does it match the expected schema?

## Guardrail Frameworks

| Tool | Notes |
|------|-------|
| Guardrails AI | Python library, declarative rules, validators |
| NeMo Guardrails (NVIDIA) | Dialog-based, conversational guardrails |
| LlamaGuard (Meta) | Fine-tuned classifier for harmful content |
| Custom classifiers | Most control, most work |

## Audit Logging

For enterprise compliance, log:
- Every prompt sent to the LLM
- Every response received
- User ID, session ID, timestamp
- Which model and version
- Any guardrail triggers

Logs must be tamper-evident and retained per compliance requirements.

## Practical Layered Defense

```
Input → [PII scan] → [prompt injection check] → LLM → [output PII scan] → [toxicity check] → [format validation] → User
```

Don't rely on a single guardrail. Defense in depth.
