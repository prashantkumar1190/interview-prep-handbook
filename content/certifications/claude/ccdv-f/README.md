---
id: cert-claude-ccdv-f-overview
title: "CCDV-F — Claude Certified Developer: Foundations"
slug: /certifications/claude/ccdv-f/overview
track: certifications
prerequisites: []
minutes: 6
tags: []
---

# CCDV-F — Claude Certified Developer: Foundations

**Cost:** ~$125 · **Duration:** 120 min · **Passing score:** 720/1000

## Exam Focus Areas

1. API integration and authentication
2. Structured outputs
3. Tool calling (function calling)
4. MCP servers
5. Basic evals

---

## 1. API Integration & Authentication

### Models (know these cold)

| Model | ID | Context | Input $/1M | Output $/1M |
|-------|----|---------|------------|-------------|
| Claude Opus 5.5 | `claude-opus-5-5` | 1M | $4.00 | $20.00 |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | 1M | $2.00 | $10.00 |
| Claude Haiku 5.5 | `claude-haiku-5-5` | 1M | $0.10 | $0.50 |

**Rule:** default to `claude-opus-5-5` unless cost/latency requires otherwise. Never use `claude-sonnet-*` as default.

### Authentication

Credential resolution order (first match wins):
1. `ANTHROPIC_API_KEY`
2. `ANTHROPIC_AUTH_TOKEN`
3. Active OAuth profile (`ant auth login`)
4. Workload Identity Federation env vars

**Key point:** a bare `Anthropic()` constructor works after `ant auth login` — you don't need an env var set.

### Basic Request Pattern

```java
import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.models.messages.*;

AnthropicClient client = AnthropicOkHttpClient.builder().build();

Message response = client.messages().create(
    MessageCreateParams.builder()
        .model(Model.CLAUDE_OPUS_5_5)
        .maxTokens(4096)
        .addUserMessage("Hello")
        .build()
);
System.out.println(response.content().get(0).text().get().text());
```

### Thinking & Effort

**Adaptive thinking** — the current standard. Use `thinking: {type: "adaptive"}` or just omit the parameter.

- `budget_tokens` is deprecated on current models — do NOT use it
- `effort` controls depth: `low` / `medium` / `high` / `xhigh` / `max`
- Default effort is `high` for most models; `medium` for Opus 5.5 and Haiku 5.5
- Set via `output_config: {effort: "high"}` (inside `output_config`, not top-level)

**What returns 400 on current models:**
- `thinking: {type: "disabled"}` on Opus 5.5 or Sonnet 5.5
- `thinking: {type: "enabled", budget_tokens: N}` on Opus 5.5+
- Forced tool use (`tool_choice: {type: "any"}`) on Opus 5.5, Sonnet 5.5
- Assistant message prefills

### max_tokens defaults

- Non-streaming: default to `~16000`
- Streaming: default to `~64000`
- SDK requires streaming for values > ~16K to avoid HTTP timeouts
- 128K max on Opus 5.5, Sonnet 5.5, Haiku 5.5

---

## 2. Structured Outputs

Use `output_config.format` to constrain response format.

```java
Message response = client.messages().create(
    MessageCreateParams.builder()
        .model(Model.CLAUDE_OPUS_5_5)
        .maxTokens(1024)
        .outputConfig(OutputConfig.builder()
            .format(Format.ofJsonSchema(JsonSchemaFormat.builder()
                .name("result")
                .schema(JsonValue.from(Map.of(
                    "type", "object",
                    "properties", Map.of(
                        "category", Map.of("type", "string"),
                        "confidence", Map.of("type", "number")
                    ),
                    "required", List.of("category", "confidence"),
                    "additionalProperties", false
                )))
                .build()))
            .build())
        .addUserMessage("...")
        .build()
);
```

**Key points:**
- Use `output_config.format` — `output_format` is deprecated
- Incompatible with citations
- Use `client.messages.parse()` for automatic schema validation
- Incompatible with CMEK (customer-managed encryption keys)

---

## 3. Tool Calling (Function Calling)

### How it works

1. Define tools with JSON schema
2. Claude decides which tool to call and with what arguments
3. You execute the tool, return the result
4. Claude continues reasoning

```java
List<Tool> tools = List.of(
    Tool.builder()
        .name("get_weather")
        .description("Get current weather for a city")
        .inputSchema(Tool.InputSchema.builder()
            .properties(JsonValue.from(Map.of(
                "city", Map.of("type", "string", "description", "City name")
            )))
            .build())
        .build()
);

Message response = client.messages().create(
    MessageCreateParams.builder()
        .model(Model.CLAUDE_OPUS_5_5)
        .maxTokens(4096)
        .tools(tools)
        .addUserMessage("What's the weather in Berlin?")
        .build()
);

// Check stop_reason
if (response.stopReason() == StopReason.TOOL_USE) {
    ContentBlock toolUse = response.content().stream()
        .filter(b -> b.type() == ContentBlock.Type.TOOL_USE)
        .findFirst().orElseThrow();
    // Execute toolUse.name() with toolUse.input()
    // Return result in next message as TOOL_RESULT
}
```

### Strict Tool Use

Add `strict: true` to guarantee schema-valid arguments:

```json
{
    "name": "my_tool",
    "strict": true,
    "input_schema": {
        "type": "object",
        "properties": {},
        "required": [],
        "additionalProperties": false
    }
}
```

### Parallel Tool Use

Claude may return multiple `tool_use` blocks in one message. Execute concurrently, return all `tool_result` blocks in a **single** user message.

### Tool Runner (SDK Helper)

The SDK's tool runner handles the loop for you:

```java
// Java SDK: implement the agentic loop manually
// The SDK does not have a built-in tool_runner equivalent; iterate until stop_reason != TOOL_USE
Message response = client.messages().create(params);
while (response.stopReason() == StopReason.TOOL_USE) {
    List<ToolResultBlockParam> results = executeTools(response);
    response = client.messages().create(
        paramsWithToolResults(params, response, results)
    );
}
```

### Server-Side Tools

Anthropic-hosted tools — no client execution needed:

| Tool | Type | Use |
|------|------|-----|
| Web search | `web_search_20260209` | Search the web |
| Web fetch | `web_fetch_20260209` | Fetch a URL |
| Code execution | `code_execution_20260521` | Run Python server-side |

---

## 4. MCP Servers

MCP (Model Context Protocol) lets Claude connect to external tools and data sources.

**Two required pieces:**
```java
// 1. Declare the MCP server
List<RequestMcpServer> mcpServers = List.of(
    RequestMcpServer.ofUrl(UrlMcpServer.builder()
        .url("https://...")
        .name("my_server")
        .build())
);

// 2. Add MCP toolset in tools
List<ToolUnion> tools = List.of(
    ToolUnion.ofMcpToolset(McpToolsetTool.builder()
        .mcpServerName("my_server")
        .build())
);

// Beta header required: "anthropic-beta: mcp-client-2025-11-20"
```

**Common mistake:** declaring `mcp_servers` without the matching `mcp_toolset` entry in `tools` — this returns a validation error.

---

## 5. Basic Evals

### Why evals matter

LLM outputs are probabilistic. Without evals, you can't know if a prompt change helped or hurt.

### Three eval approaches

| Type | Method | Use When |
|------|--------|----------|
| Exact match / heuristic | Compare output to expected | Structured output, classification |
| LLM-as-judge | Use Claude to grade outputs | Open-ended answers, style |
| Human evaluation | Manual review | Ground truth, calibration |

### Offline eval pipeline

```
1. Create a golden dataset (20-50 examples minimum)
2. Run your system on the dataset
3. Score each output (heuristic + LLM judge)
4. Track scores over time
5. Gate deployments on score threshold
```

### Key principle

Build evals before optimizing. If you can't measure it, you can't improve it.

---

## Common 400 Errors to Know

| Scenario | Returns 400 |
|----------|-------------|
| `thinking: {type: "disabled"}` on Opus 5.5 or Sonnet 5.5 | Yes |
| `budget_tokens` on any model newer than Opus 4.6 | Yes |
| `tool_choice: {type: "any"}` on Opus 5.5, Sonnet 5.5 | Yes |
| Assistant message prefill on current models | Yes |
| `output_config.format` with `citations: {enabled: true}` | Yes |
| MCP servers without matching toolset in `tools` | Yes |

---

## Practice Questions

1. What is the correct way to enable extended thinking on `claude-opus-5-5`?
2. What happens if you send `budget_tokens` to Claude Opus 5.5?
3. How do you return results from parallel tool calls?
4. What field replaces the deprecated `output_format` parameter?
5. What two things must you include when using an MCP server in a request?
6. What is the minimum golden dataset size for a useful offline eval?
7. What is the credential resolution order when `ANTHROPIC_API_KEY` is not set?
