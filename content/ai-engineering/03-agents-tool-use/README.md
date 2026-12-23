---
id: ai-agents-tool-use-overview
title: Module 03 — Agents & Tool Use
slug: /ai-engineering/agents-tool-use/overview
track: ai-engineering
prerequisites: []
minutes: 8
tags: []
---

# Module 03 — Agents & Tool Use

## What Is an Agent

An LLM that can take actions — not just generate text. It calls tools, observes results, and loops until the task is done.

```
User goal → LLM reasons → picks tool → calls tool → observes result → reasons again → … → final answer
```

## ReAct Pattern

**Reason + Act** — the foundation of most agent frameworks.

Each loop iteration:
1. **Thought:** LLM reasons about what to do next
2. **Action:** LLM selects and calls a tool
3. **Observation:** tool returns a result
4. Repeat until done

**Why it works:** writing out reasoning before acting improves decision quality (chain-of-thought effect).

## Function / Tool Calling

Modern LLMs (GPT-4, Claude, Gemini) have native function calling:
1. Define tools as JSON schemas with name, description, parameters
2. LLM decides which tool to call and with what arguments
3. You execute the tool, return the result
4. LLM continues reasoning with the result

**Key design principle:** tool descriptions are prompts. Write them like documentation for a junior engineer.

---

## Loop Engineering

This is the part most tutorials skip. The ReAct *idea* is simple. Building a production loop that doesn't blow up is not.

### The Minimal Loop (Java)

```java
// Using Anthropic Java SDK
Map<String, Object> runAgent(String task, List<Map<String, Object>> tools, int maxIterations) {
    List<Map<String, Object>> messages = new ArrayList<>();
    messages.add(Map.of("role", "user", "content", task));
    int totalTokens = 0;

    for (int i = 0; i < maxIterations; i++) {
        Message response = client.messages().create(
            CreateMessageRequest.builder()
                .model("claude-opus-5-5")
                .maxTokens(4096)
                .tools(tools)
                .messages(messages)
                .build()
        );

        totalTokens += response.usage().inputTokens() + response.usage().outputTokens();

        // Agent is done
        if ("end_turn".equals(response.stopReason())) {
            String finalText = response.content().stream()
                .filter(b -> b instanceof TextBlock)
                .map(b -> ((TextBlock) b).text())
                .findFirst().orElse("");
            return Map.of("result", finalText, "iterations", i + 1, "tokens", totalTokens);
        }

        // Agent wants to call tools
        if ("tool_use".equals(response.stopReason())) {
            // Add assistant's message (with tool_use blocks) to history
            messages.add(Map.of("role", "assistant", "content", response.content()));

            // Execute all tool calls, collect results
            List<Map<String, Object>> toolResults = new ArrayList<>();
            for (ContentBlock block : response.content()) {
                if (block instanceof ToolUseBlock toolUse) {
                    Object result = executeTool(toolUse.name(), toolUse.input());
                    toolResults.add(Map.of(
                        "type", "tool_result",
                        "tool_use_id", toolUse.id(),
                        "content", String.valueOf(result)
                    ));
                }
            }

            // Return all results in a single user message
            messages.add(Map.of("role", "user", "content", toolResults));
        } else {
            // Unexpected stop_reason
            break;
        }
    }

    throw new RuntimeException("Agent did not complete within " + maxIterations + " iterations");
}
```

### Loop Safety Checks

Three things every production loop must enforce:

```java
class AgentLoop {
    private final int maxIterations;
    private final int maxTokens;
    private final int maxNoProgress;

    private int iterations = 0;
    private int totalTokens = 0;
    private int noProgressStreak = 0;
    private List<Map<String, Object>> lastToolResults = List.of();

    AgentLoop(int maxIterations, int maxTokens, int maxNoProgress) {
        this.maxIterations = maxIterations;
        this.maxTokens = maxTokens;
        this.maxNoProgress = maxNoProgress;
    }

    void check(Message response, List<Map<String, Object>> toolResults) {
        iterations++;
        totalTokens += response.usage().inputTokens() + response.usage().outputTokens();

        if (iterations >= maxIterations)
            throw new LoopLimitException("max iterations reached");

        if (totalTokens >= maxTokens)
            throw new BudgetException("token budget exceeded");

        // Detect no-progress: same tool results as last round
        if (toolResults.equals(lastToolResults)) noProgressStreak++;
        else noProgressStreak = 0;
        lastToolResults = toolResults;

        if (noProgressStreak >= maxNoProgress)
            throw new StuckException("agent not making progress");
    }

    int getTotalTokens() { return totalTokens; }
}
```

### Context Window Management

Long loops fill the context window. Strategies:

| Problem | Solution |
|---------|----------|
| Tool results too verbose | Summarize before adding to messages |
| Conversation history too long | Truncate old messages (keep system + recent N) |
| Large file contents | Chunk and retrieve only relevant parts |

```java
String compressToolResult(String result, int maxChars) {
    if (result.length() <= maxChars) return result;
    return result.substring(0, maxChars) +
        "\n[... truncated, " + (result.length() - maxChars) + " chars omitted]";
}
```

---

## Agent Factory Pattern

An Agent Factory is a function (or class) that constructs agents with a specific persona, toolset, and constraints. It's how you build a fleet of specialized agents from a common base.

### Why a Factory?

Without it, every agent is hand-assembled. With it, you define an agent once and stamp out instances:

```java
// Returns an agent function (Supplier<AgentResult>) bound to a specific role and toolset.
Supplier<AgentResult> createAgent(
        String role,
        List<Map<String, Object>> tools,
        String systemPrompt,
        int maxTokens,
        String model) {

    return () -> {
        // Caller supplies the task via a wrapper; here we show the loop skeleton
        return (task, context) -> {
            String enrichedTask = context != null
                ? "Context:\n" + formatContext(context) + "\n\nTask:\n" + task
                : task;

            List<Map<String, Object>> messages = new ArrayList<>(
                List.of(Map.of("role", "user", "content", enrichedTask))
            );

            AgentLoop loop = new AgentLoop(20, maxTokens, 3);

            while (true) {
                Message response = client.messages().create(
                    CreateMessageRequest.builder()
                        .model(model)
                        .maxTokens(4096)
                        .system(systemPrompt)
                        .tools(tools)
                        .messages(messages)
                        .build()
                );

                loop.check(response, List.of());

                if ("end_turn".equals(response.stopReason())) {
                    return new AgentResult(extractText(response), role, loop.getTotalTokens());
                }

                // ... tool use loop (same pattern as runAgent above)
            }
        };
    };
}

// Stamp out specialized agents:
var researcher = createAgent(
    "researcher",
    List.of(webSearchTool, fetchUrlTool),
    "You are a research specialist. Find accurate, cited information.",
    100_000, "claude-opus-5-5"
);

var writer = createAgent(
    "writer",
    List.of(formatMarkdownTool, spellCheckTool),
    "You are a technical writer. Turn research into clear documentation.",
    100_000, "claude-opus-5-5"
);

var reviewer = createAgent(
    "reviewer",
    List.of(),
    "You are a critical reviewer. Find gaps, errors, and inconsistencies.",
    100_000, "claude-opus-5-5"
);
```

### Registering Agents (Registry Pattern)

```java
class AgentRegistry {
    private static final Map<String, BiFunction<String, Map<String, Object>, AgentResult>> agents = new HashMap<>();

    static void register(String name, BiFunction<String, Map<String, Object>, AgentResult> agent) {
        agents.put(name, agent);
    }

    static BiFunction<String, Map<String, Object>, AgentResult> get(String name) {
        if (!agents.containsKey(name))
            throw new IllegalArgumentException("No agent registered: " + name);
        return agents.get(name);
    }
}

// Register at startup:
static {
    AgentRegistry.register("procurement_analyst", createAgent(
        "procurement_analyst",
        List.of(searchSuppliersT, getPricingTool),
        "You analyze procurement data.",
        100_000, "claude-opus-5-5"
    ));
}

// Anywhere in the codebase:
var analyst = AgentRegistry.get("procurement_analyst");
AgentResult result = analyst.apply("Compare suppliers for office supplies in Q4", null);
```

---

## Multi-Agent Orchestration

**When a single agent isn't enough:** task too complex, requires specialized subagents, parallelism needed.

### Orchestrator Pattern

```java
String orchestrate(String task) {
    // Step 1: Planner decides how to decompose
    Plan plan = plannerAgent.apply(task, null);
    // Returns steps: [{step: 1, agent: "researcher", task: "..."}, ...]

    // Step 2: Execute steps sequentially, passing accumulated results as context
    Map<Integer, AgentResult> results = new HashMap<>();
    for (Step step : plan.getSteps()) {
        var agent = AgentRegistry.get(step.getAgent());
        results.put(step.getStep(), agent.apply(step.getTask(), Map.copyOf(results)));
    }

    // Step 3: Synthesizer combines results
    return synthesizerAgent.apply(task, Map.copyOf(results)).getOutput();
}
```

### Pattern Comparison

| Pattern | Shape | Use When |
|---------|-------|----------|
| Sequential pipeline | A → B → C | Each stage refines or transforms output |
| Parallel fan-out | A → [B, C, D] → merge | Subtasks are independent |
| Critic / reviser loop | Generator ⇄ Reviewer | Quality gate needed |
| Hierarchical | Manager → workers | Tasks mirror team structure |
| Voting / debate | Multiple agents answer same question | High-stakes decisions |

### Parallel Fan-Out (Java)

```java
// Run multiple (agentName, task) pairs concurrently using CompletableFuture
List<AgentResult> fanOut(List<Map.Entry<String, String>> agentTasks) {
    List<CompletableFuture<AgentResult>> futures = agentTasks.stream()
        .map(e -> CompletableFuture.supplyAsync(
            () -> AgentRegistry.get(e.getKey()).apply(e.getValue(), null)
        ))
        .collect(Collectors.toList());

    return futures.stream()
        .map(CompletableFuture::join)
        .collect(Collectors.toList());
}

// Example
List<AgentResult> results = fanOut(List.of(
    Map.entry("researcher", "Find top 5 suppliers for laptops"),
    Map.entry("researcher", "Find top 5 suppliers for monitors"),
    Map.entry("researcher", "Find top 5 suppliers for keyboards")
));
```

---

## Planning

**Single-step tools:** simple lookup, calculation, search  
**Multi-step planning:** agent must sequence multiple tools to achieve a goal

**Common failure modes:**

| Failure | Why it happens | Fix |
|---------|---------------|-----|
| Infinite loop | Agent retries same failing tool | No-progress detector |
| Hallucinated tool call | Model invents a tool name | Validate tool name before execution |
| Context overflow | History grows too large | Compress tool results, prune history |
| Task scope creep | Agent expands beyond original task | Add scope constraints to system prompt |
| Premature termination | Agent stops before task is complete | Explicit completion criteria |

---

## Memory in Agents

| Type | What | How |
|------|------|-----|
| In-context | Within the current conversation | Include in messages array |
| External (episodic) | Past interactions, stored and retrieved | RAG over conversation history |
| Semantic | Distilled facts, summaries | Explicit write to memory store |
| Procedural | How to do things | Fine-tuning or system prompt |

**Practical pattern:** after each agent run, extract key facts and write to Redis:

```java
void extractAndStoreMemory(AgentResult agentResult, String tenantId) {
    AgentResult facts = extractionAgent.apply(
        "Extract key facts from: " + agentResult.getOutput(), null
    );
    for (Fact fact : facts.getItems()) {
        redis.hset("memory:" + tenantId, fact.getKey(), fact.getValue());
    }
}
```

---

## Frameworks

| Framework | Notes |
|-----------|-------|
| LangGraph | Graph-based workflows, good for complex state machines |
| CrewAI | Role-based multi-agent teams |
| AutoGen | Microsoft, multi-agent conversation |
| Claude Agent SDK | Anthropic's managed agents with hosted sandbox |
| Raw function calling | Maximum control, minimum magic |

**Recommendation:** implement ReAct from scratch (the loop above) before using any framework. You'll understand what the frameworks are hiding — and you'll know when to reach for one vs when it's overkill.
