---
id: ai-rag
title: RAG — Retrieval-Augmented Generation
slug: /ai-engineering/rag
track: ai-engineering
prerequisites: []
minutes: 6
tags: []
---

# RAG — Retrieval-Augmented Generation

## Why RAG

LLMs freeze at training cutoff and can't see your private data. RAG injects relevant context at query time — no retraining needed, knowledge stays fresh.

```
RAG pipeline:
Query → [Retrieval] relevant chunks → [Augmentation] inject into prompt → [Generation] LLM answers
```

**Core insight:** instead of "teach the model everything," teach it nothing and retrieve what it needs per query.

---

## Chunking

Split documents into retrieval units. Too small → missing context. Too large → noisy, wastes tokens.

| Strategy | How | Use when |
|----------|-----|----------|
| **Fixed size** | Split every N tokens, overlap M | Simple baseline, mixed content |
| **Sentence/paragraph** | Natural language boundaries | Well-formatted prose |
| **Semantic** | Split on topic shifts (embedding clustering) | Long documents with distinct sections |
| **Document structure** | Split on headers/sections | Markdown, HTML, structured docs |
| **Recursive** | Try paragraph → sentence → character until ≤ N | Generic fallback |

**Practical defaults:**
- Chunk size: 256-512 tokens
- Overlap: 10-20% of chunk size (preserves boundary context)

```java
// Using LangChain4j's DocumentSplitter (dev.langchain4j:langchain4j)
DocumentSplitter splitter = DocumentSplitters.recursive(400, 50);
List<TextSegment> chunks = splitter.split(Document.from(document));
// separators tried in order: "\n\n", "\n", ". ", " ", ""
```

---

## Retrieval

### Dense Retrieval (Vector Search)

Convert query and chunks to embeddings → find nearest neighbors by cosine similarity.

```java
// Using OpenAI Java SDK (com.openai:openai-java)
OpenAIClient client = OpenAIOkHttpClient.fromEnv();

double[] embed(String text) {
    EmbeddingCreateResponse resp = client.embeddings().create(
        EmbeddingCreateParams.builder()
            .model("text-embedding-3-small")
            .input(text)
            .build()
    );
    List<Double> emb = resp.data().get(0).embedding();
    return emb.stream().mapToDouble(Double::doubleValue).toArray();
}

List<String> retrieve(String query, List<String> chunks, int k) {
    double[] queryEmb = embed(query);
    double[] scores = new double[chunks.size()];
    for (int i = 0; i < chunks.size(); i++) {
        scores[i] = cosineSim(queryEmb, embed(chunks.get(i)));
    }
    Integer[] indices = IntStream.range(0, chunks.size()).boxed().toArray(Integer[]::new);
    Arrays.sort(indices, (a, b) -> Double.compare(scores[b], scores[a]));
    return Arrays.stream(indices, 0, k).map(chunks::get).collect(Collectors.toList());
}
```

**Good for:** semantic meaning, paraphrases, conceptual matches

### Sparse Retrieval (BM25/TF-IDF)

Keyword-based: exact term matches, weighted by frequency and rarity.

```java
// Using Apache Lucene or a BM25 library (e.g. com.github.rinde:bm25) for Java
List<String> bm25Retrieve(String query, List<String> chunks, int k) {
    List<String[]> tokenized = chunks.stream()
        .map(c -> c.split("\\s+"))
        .collect(Collectors.toList());
    double[] scores = computeBm25Scores(query.split("\\s+"), tokenized);
    Integer[] indices = IntStream.range(0, chunks.size()).boxed().toArray(Integer[]::new);
    Arrays.sort(indices, (a, b) -> Double.compare(scores[b], scores[a]));
    return Arrays.stream(indices, 0, k).map(chunks::get).collect(Collectors.toList());
}
```

**Good for:** exact names, IDs, product codes, technical jargon

### Hybrid Retrieval (Best of Both)

```java
List<String> hybridRetrieve(String query, List<String> chunks, int k, double alpha) {
    double[] denseScores  = getDenseScores(query, chunks);   // normalize to [0,1]
    double[] sparseScores = getSparseScores(query, chunks);  // normalize to [0,1]

    double[] combined = new double[chunks.size()];
    for (int i = 0; i < chunks.size(); i++) {
        combined[i] = alpha * denseScores[i] + (1 - alpha) * sparseScores[i];
    }

    Integer[] indices = IntStream.range(0, chunks.size()).boxed().toArray(Integer[]::new);
    Arrays.sort(indices, (a, b) -> Double.compare(combined[b], combined[a]));
    return Arrays.stream(indices, 0, k).map(chunks::get).collect(Collectors.toList());
}
```

---

## Re-ranking

Retrieval gets top-K candidates. Re-ranking uses a more expensive model to pick the best N from K.

```
Query → Retrieve top 20 (fast) → Re-rank top 20 (slow but better) → Return top 5
```

```java
// Cross-encoder re-ranking — using Cohere Rerank API or ONNX Runtime for Java
// Example with Cohere Java SDK:
List<String> rerank(String query, List<String> candidates, int topN) {
    CohereRerankResponse response = cohereClient.rerank(
        RerankRequest.builder()
            .model("rerank-english-v3.0")
            .query(query)
            .documents(candidates)
            .topN(topN)
            .build()
    );
    return response.results().stream()
        .map(r -> candidates.get(r.index()))
        .collect(Collectors.toList());
}
```

**Why re-rank:** bi-encoders (dense retrieval) are fast but compare embeddings separately. Cross-encoders score query+document together — more context, more accurate, but N² cost.

---

## Vector Databases

| DB | Strengths | Use when |
|----|-----------|---------|
| **Pinecone** | Managed, simple API | Quick start, don't want infra |
| **Weaviate** | Schema enforcement, hybrid search | Structured data, hybrid |
| **Qdrant** | Fast, Rust core, good filtering | High performance needs |
| **pgvector** | PostgreSQL extension | Already on Postgres |
| **ChromaDB** | Simple, local dev | Prototyping |
| **FAISS** | In-memory, fastest | Offline/batch, no persistence needed |

```java
// pgvector with JDBC (add pgvector-java driver: com.pgvector:pgvector)
try (Connection conn = DriverManager.getConnection(jdbcUrl, props)) {
    PGvector.addVectorType(conn);

    // Create table with vector column
    try (Statement st = conn.createStatement()) {
        st.execute("""
            CREATE TABLE IF NOT EXISTS chunks (
                id SERIAL PRIMARY KEY,
                content TEXT,
                embedding vector(1536)
            )
        """);
    }

    // Insert
    try (PreparedStatement ps = conn.prepareStatement(
            "INSERT INTO chunks (content, embedding) VALUES (?, ?)")) {
        ps.setString(1, content);
        ps.setObject(2, new PGvector(embedding));
        ps.executeUpdate();
    }

    // Search
    try (PreparedStatement ps = conn.prepareStatement("""
            SELECT content, 1 - (embedding <=> ?::vector) AS similarity
            FROM chunks
            ORDER BY embedding <=> ?::vector
            LIMIT 5
            """)) {
        PGvector queryVec = new PGvector(queryEmb);
        ps.setObject(1, queryVec);
        ps.setObject(2, queryVec);
        try (ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                System.out.println(rs.getString("content") + " " + rs.getDouble("similarity"));
            }
        }
    }
}
```

---

## Advanced RAG Patterns

### Metadata Filtering

Before vector search, filter by metadata:

```java
// Instead of searching all 1M chunks, filter first
// Example using Qdrant Java client:
List<ScoredPoint> results = qdrantClient.searchAsync(SearchPoints.newBuilder()
    .setCollectionName("chunks")
    .addAllVector(queryEmbList)
    .setFilter(Filter.newBuilder()
        .addMust(condition("tenant_id", "acme"))
        .addMust(condition("document_type", "invoice"))
        .addMust(condition("year", 2024)))
    .setLimit(10)
    .build()
).get();
```

### Parent-Child Chunking

Index small chunks for precision; retrieve parent chunks for context:

```
Document → Parent chunks (1000 tokens) → Child chunks (200 tokens)
Index child chunks for retrieval → return parent chunk to LLM
```

Small chunks → more precise retrieval. Large parent → more context for generation.

### Query Rewriting

Poor queries → poor retrieval. Rewrite before retrieving:

```java
String rewriteQuery(String originalQuery, String chatHistory) {
    String prompt = String.format("""
        Given this conversation history and question,
        rewrite the question to be self-contained for document retrieval.

        History: %s
        Question: %s

        Rewritten question:""", chatHistory, originalQuery);
    return llm.complete(prompt);
}
```

### HyDE (Hypothetical Document Embedding)

Generate a hypothetical answer, embed it, retrieve based on the answer's embedding:

```java
List<String> hydeRetrieve(String query, List<String> chunks, int k) {
    // Generate hypothetical answer
    String hypDoc = llm.complete("Write a short passage that answers: " + query);

    // Retrieve based on hypothetical document embedding (not query)
    double[] hypEmb = embed(hypDoc);
    return retrieveByEmbedding(hypEmb, chunks, k);
}
```

Works because answer-to-answer similarity is often better than query-to-answer similarity.

---

## RAG Failure Modes

| Failure | Symptom | Fix |
|---------|---------|-----|
| Retrieval miss | LLM says "I don't know" despite relevant docs | Better chunking, hybrid search |
| Wrong chunk | Correct topic but missing detail | Smaller chunks + parent retrieval |
| Context lost | LLM ignores retrieved content | Reorder (key info first/last), reduce chunk count |
| Hallucination mix | LLM blends retrieved facts with made-up ones | Explicit "only use provided context" instruction |
| Poor queries | Ambiguous/vague queries miss relevant docs | Query rewriting, conversation history |
| Stale index | Retrieved content is outdated | Re-indexing pipeline with freshness tracking |

