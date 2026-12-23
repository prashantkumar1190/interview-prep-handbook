---
id: cert-claude-ccar-f-overview
title: "CCAR-F — Claude Certified Architect: Foundations"
slug: /certifications/claude/ccar-f/overview
track: certifications
prerequisites: []
minutes: 6
tags: []
---

# CCAR-F — Claude Certified Architect: Foundations

**Cost:** ~$125 · **Duration:** 120 min · **Passing score:** 720/1000

## Exam Focus Areas

1. Scoping solutions — when to use Claude and how
2. Agentic architecture
3. MCP integration
4. Claude Code workflows

---

## 1. Scoping Solutions

### The Decision Framework

Before writing any code, answer these questions:

| Question | Guides |
|----------|--------|
| Does the task require open-ended reasoning? | Whether to use an LLM at all |
| Is there a correct answer to compare against? | Whether exact-match evals work |
| Does the task require multiple steps with tool use? | Single call vs agent |
| Will the same query come from many users? | Caching strategy |
| What's the latency requirement? | Model tier and streaming |

### Which Claude Tier to Use

| Need | Model | Why |
|------|-------|-----|
| Complex reasoning, writing, analysis | `claude-opus-5-5` | Most capable, best thinking |
| Balanced speed/capability | `claude-sonnet-5-5` | Good for most production use |
| Fast, cheap, simple tasks | `claude-haiku-5-5` | Routing, classification, extraction |

**Rule:** when in doubt, prototype with Opus. Optimize to smaller models only after evals confirm quality holds.

### Single Call vs Workflow vs Agent

```
Task well-defined with known steps?
├── Yes → Workflow (you control the loop)
└── No → needs exploration?
    ├── No → Single call
    └── Yes → Agent
```

**Agent adds cost and complexity.** Only use it when the model genuinely needs to decide what to do next based on intermediate results.

---

## 2. Agentic Architecture

### The ReAct Loop

The fundamental pattern for agents:

```
while not done:
    1. Think (reasoning trace)
    2. Act (call a tool)
    3. Observe (read tool result)
    4. Repeat or stop
```

### Tool Design Principles

**Good tools are:**
- Atomic — do one thing
- Idempotent — safe to call multiple times
- Descriptive — the name and description tell Claude exactly what it does and when to use it
- Bounded — have clear success/failure states

```json
{
    "name": "search_supplier_catalog",
    "description": "Search the supplier product catalog by keyword. Use when you need to find products matching a description. Returns up to 10 results with product_id, name, price, and availability.",
    "input_schema": {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "Search keywords"
            },
            "category": {
                "type": "string",
                "enum": ["electronics", "office", "facilities"],
                "description": "Optional category filter"
            }
        },
        "required": ["query"]
    }
}
```

### Multi-Agent Patterns

| Pattern | Shape | Use When |
|---------|-------|----------|
| Orchestrator-subagent | One coordinator spawns specialized agents | Tasks decompose into parallel independent subtasks |
| Pipeline | Output of one agent is input of next | Sequential transformation, each stage adds something |
| Critic-reviser | Generator + reviewer in a loop | Quality bar must be met before output is acceptable |
| Voting / debate | Multiple agents answer, coordinator decides | High-stakes decisions needing cross-verification |

### Context Management in Long Agents

Agents run out of context. Design for it:

- Compress tool results before adding to context (summarize verbose API responses)
- Use external memory (vector store, Redis) for information the agent may need to recall
- Design tools that return only what's needed, not full objects

### Failure Modes to Architect Around

| Failure | Prevention |
|---------|------------|
| Infinite tool loop | Hard iteration limit + token budget guard |
| Tool call with invalid args | Strict tool schema + validate input before executing |
| Hallucinated tool calls | Verify tool_name exists before executing |
| Context overflow | Monitor context length, compress or truncate early |
| Runaway cost | Per-request token limits, per-session budget cap |

---

## 3. MCP Integration

### What MCP Gives You

Model Context Protocol (MCP) lets a Claude-powered system connect to external resources — databases, APIs, file systems — through a standardized interface.

**Key insight:** MCP servers expose tools AND resources. Tools are functions Claude can call. Resources are data Claude can read (documents, database rows, files).

### MCP in System Design

Design decisions:
1. **What goes in MCP vs custom tools?** Use MCP for reusable integrations (a company-wide ERP connector). Use custom tools for one-off logic.
2. **Local vs remote MCP server?** Local (stdio) for single-agent setups. Remote (SSE/HTTP) for multi-tenant or cloud deployments.
3. **Authentication:** MCP servers can require auth tokens. Use Vault credentials to avoid exposing secrets in the client.

### MCP Architecture Pattern

```
Claude App
    │
    ├── MCP Server: Procurement API
    │       ├── Tool: search_purchase_orders
    │       ├── Tool: get_supplier_info
    │       └── Resource: active_contracts
    │
    └── MCP Server: Internal Knowledge Base
            ├── Tool: search_documents
            └── Resource: policy_documents
```

## 4. Claude Code Workflows

### What Claude Code Is

Claude Code is a CLI tool that runs Claude in a code-aware context. It:
- Has access to the file system (read/write/edit)
- Can run shell commands, tests, linters
- Maintains conversation context across turns
- Can be driven non-interactively via `--print`

### Architecting Claude Code into Workflows

**Common patterns:**

| Workflow | Claude Code Role |
|----------|-----------------|
| PR review | Reads diff, outputs structured review |
| Test generation | Reads source file, writes test file |
| Bug investigation | Reads logs + code, identifies root cause |
| Code migration | Reads old code, applies transformation, runs tests |
| Documentation | Reads code, writes/updates README |

### CLAUDE.md as System Prompt

The `CLAUDE.md` file in the repo root is loaded automatically as context. Use it to:
- Define coding conventions the agent should follow
- Specify which commands to use (test runner, linter)
- Set scope constraints ("only modify files in `src/`")
- Provide domain knowledge the agent needs

**Design principle:** a well-written `CLAUDE.md` replaces most of a system prompt.

### Hooks

Claude Code hooks execute shell commands at lifecycle events:

| Hook | Fires when | Use for |
|------|------------|---------|
| `PreToolUse` | Before any tool call | Validate, log, block |
| `PostToolUse` | After any tool call | Record, transform output |
| `Notification` | Background events | Alerts, Slack messages |
| `Stop` | Claude finishes responding | Cleanup, summaries |

Hooks are configured in `.claude/settings.json`:
```json
{
    "hooks": {
        "PostToolUse": [
            {
                "matcher": "Edit",
                "hooks": [
                    {"type": "command", "command": "npm run lint --fix"}
                ]
            }
        ]
    }
}
```

### Session Management

For automation, Claude Code sessions can be:
- **One-shot:** `claude --print "task"` — single task, exit
- **Continued:** pass `--session-id` to resume context
- **Headless:** run in CI/CD with `--no-interactive`

---

## Practice Questions

1. When should you choose an agent over a workflow? What question do you ask?
2. What are the two things that make a tool description good?
3. What is the orchestrator-subagent pattern and when does it apply?
4. What three things should a `CLAUDE.md` always include?
5. What is the purpose of MCP resources vs MCP tools?
6. What hook fires before every tool call in Claude Code?
7. Name three failure modes you must architect around in any agentic system.
