---
id: ai-agents-tool-use-agents
title: Agents & Tool Use
slug: /ai-engineering/agents-tool-use/agents
track: ai-engineering
prerequisites: []
minutes: 5
tags: []
---

# Agents & Tool Use

## What Is an Agent

An LLM that can take actions — not just generate text. It calls tools, observes results, and loops until the task is done.

```
User goal → LLM reasons → picks tool → calls tool → observes result → reasons → … → final answer
```

The key shift: **the LLM decides the control flow**, not your application code.

---

## ReAct Pattern

**Reason + Act** — foundation of most agent frameworks.

Each loop iteration:
1. **Thought:** LLM reasons about what to do next
2. **Action:** LLM selects and calls a tool
3. **Observation:** tool returns a result
4. Repeat until task is done

```
User: "What's the current stock price of AAPL and how does it compare to last week?"

Thought: I need to get the current price and the price from 7 days ago.
Action: get_stock_price(ticker="AAPL", date="today")
Observation: {"price": 185.20, "date": "2024-01-15"}

Thought: Now I need last week's price.
Action: get_stock_price(ticker="AAPL", date="2024-01-08")
Observation: {"price": 182.10, "date": "2024-01-08"}

Thought: I have both prices. AAPL went from 182.10 to 185.20, an increase of $3.10 (1.7%).
Final Answer: AAPL is currently $185.20, up $3.10 (1.7%) from $182.10 last week.
```

---

## Function Calling / Tool Use

Modern provider APIs support structured tool calling directly:

```java
// Using the Anthropic Java SDK
AnthropicClient client = new AnthropicClient();

List<Map<String, Object>> tools = List.of(
    Map.of(
        "name", "get_weather",
        "description", "Get current weather for a location",
        "input_schema", Map.of(
            "type", "object",
            "properties", Map.of(
                "location", Map.of("type", "string", "description", "City name"),
                "unit", Map.of("type", "string", "enum", List.of("celsius", "fahrenheit"))
            ),
            "required", List.of("location")
        )
    )
);

String runAgent(String userMessage) {
    List<Map<String, Object>> messages = new ArrayList<>(List.of(
        Map.of("role", "user", "content", userMessage)
    ));

    while (true) {
        Message response = client.messages().create(
            CreateMessageParams.builder()
                .model("claude-opus-5-5")
                .maxTokens(4096)
                .tools(tools)
                .messages(messages)
                .build()
        );

        // If no tool calls, we're done
        if ("end_turn".equals(response.getStopReason())) {
            return response.getContent().get(0).getText();
        }

        // Execute tool calls
        messages.add(Map.of("role", "assistant", "content", response.getContent()));

        List<Map<String, Object>> toolResults = new ArrayList<>();
        for (ContentBlock block : response.getContent()) {
            if ("tool_use".equals(block.getType())) {
                Object result = executeTool(block.getName(), block.getInput());
                toolResults.add(Map.of(
                    "type", "tool_result",
                    "tool_use_id", block.getId(),
                    "content", String.valueOf(result)
                ));
            }
        }

        messages.add(Map.of("role", "user", "content", toolResults));
    }
}

Object executeTool(String name, Map<String, Object> inputs) {
    if ("get_weather".equals(name)) {
        // actual implementation
        return Map.of("temp", 22, "condition", "sunny");
    }
    return null;
}
```

---

## Agent Architectures

### Single Agent with Tools

```
User → Agent (LLM) → Tools → User

Tools: search, calculator, code executor, DB query, API calls
```

Good for: most single-task automation.

### Orchestrator + Subagents

```
User → Orchestrator (high-level reasoning)
         → Research Agent (search, summarize)
         → Code Agent (write + execute code)
         → Review Agent (check output)
         → User
```

Good for: complex tasks where different capabilities are needed.

```java
// Orchestrator pattern
class OrchestratorAgent {
    private final ResearchAgent researchAgent;
    private final CodeAgent codeAgent;

    OrchestratorAgent() {
        this.researchAgent = new ResearchAgent();
        this.codeAgent = new CodeAgent();
    }

    Object run(String task) {
        // Orchestrator decides which sub-agent to use
        Plan plan = llm.plan(task);

        Map<String, Object> results = new HashMap<>();
        for (Step step : plan.getSteps()) {
            if ("research".equals(step.getType())) {
                results.put(step.getId(), researchAgent.run(step.getQuery()));
            } else if ("code".equals(step.getType())) {
                results.put(step.getId(), codeAgent.run(step.getSpec(), results));
            }
        }

        return llm.synthesize(task, results);
    }
}
```

### Loop Engineering (Critical for Production)

**Max iterations:** always set a stop condition — agents can loop forever.

```java
static final int MAX_ITERATIONS = 15;

for (int iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    Message response = llm.call(messages, tools);

    if ("end_turn".equals(response.getStopReason())) {
        return response.getContent();
    }

    // execute tools, add results
    messages = updateMessages(messages, response);
}

// Reached max iterations
return "Task could not be completed within iteration limit";
```

**Token budget:** track tokens and stop before context window fills:

```java
static final int CONTEXT_BUDGET = 100_000; // tokens

int totalTokens = 0;
while (totalTokens < CONTEXT_BUDGET) {
    Message response = llm.call(messages, tools);
    totalTokens += response.getUsage().getInputTokens() + response.getUsage().getOutputTokens();
    // ...
}
```

---

## Tool Design Principles

Good tools are **discoverable, safe, and atomic**:

```java
// BAD: vague description, unclear input
Map<String, Object> badTool = Map.of(
    "name", "do_stuff",
    "description", "Does things with the database",
    "input_schema", Map.of("query", "string")
);

// GOOD: specific, clear, with examples
Map<String, Object> goodTool = Map.of(
    "name", "search_products",
    "description", "Search the product catalog by name, category, or SKU. Returns up to 20 matching products with price, availability, and description.",
    "input_schema", Map.of(
        "type", "object",
        "properties", Map.of(
            "query", Map.of(
                "type", "string",
                "description", "Search terms (e.g., 'red wireless mouse' or 'SKU-12345')"
            ),
            "category", Map.of(
                "type", "string",
                "description", "Optional category filter: 'electronics', 'furniture', 'office-supplies'",
                "enum", List.of("electronics", "furniture", "office-supplies")
            ),
            "max_results", Map.of(
                "type", "integer",
                "description", "Maximum results to return (default 10, max 20)",
                "default", 10,
                "maximum", 20
            )
        ),
        "required", List.of("query")
    )
);
```

**Tool safety:** agents will call tools; design for misuse:
- Read-only tools are always safer
- Destructive tools require confirmation
- Scope tools narrowly (can only access tenant's data)
- Log every tool call

---

## Multi-Agent Patterns

### Factory Pattern

One factory agent spawns specialist agents for subtasks:

```java
class AgentFactory {
    Agent createAgent(String taskType) {
        if ("research".equals(taskType)) {
            return new Agent(RESEARCH_SYSTEM_PROMPT, List.of(search, fetch));
        } else if ("analysis".equals(taskType)) {
            return new Agent(ANALYSIS_SYSTEM_PROMPT, List.of(codeExecutor));
        }
        return null;
    }
}
```

### Critic-Actor

Actor generates output; Critic evaluates and provides feedback; loop until quality threshold:

```java
Object actorCriticLoop(String task, int maxRounds) {
    Object output = actor.generate(task);

    for (int i = 0; i < maxRounds; i++) {
        Critique critique = critic.evaluate(task, output);
        if (critique.getScore() >= THRESHOLD) {
            break;
        }
        output = actor.revise(task, output, critique.getFeedback());
    }

    return output;
}
```

### Handoff Pattern

Agents pass work between themselves with structured messages:

```java
// Agent A identifies it needs specialist B
Map<String, Object> handoff = Map.of(
    "to", "tax_specialist_agent",
    "context", currentConversation,
    "task", "calculate VAT implications for EU transaction",
    "urgency", "normal"
);
```

