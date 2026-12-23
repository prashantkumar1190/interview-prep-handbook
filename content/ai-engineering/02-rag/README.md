---
id: ai-rag-overview
title: Module 02 — RAG (Retrieval-Augmented Generation)
slug: /ai-engineering/rag/overview
track: ai-engineering
prerequisites: []
minutes: 3
tags: []
---

# Module 02 — RAG (Retrieval-Augmented Generation)

## Why RAG

LLMs have a knowledge cutoff and can't know your private data. RAG injects relevant context at query time — no retraining needed, knowledge stays fresh.

**RAG pipeline:**
```
Query → Retrieve relevant chunks → Inject into prompt → LLM generates answer
```

## Chunking

Split documents into pieces small enough to fit in context, large enough to be meaningful.

**Strategies:**

| Strategy | How | Use When |
|----------|-----|----------|
| Fixed size | Split every N tokens, overlap of M | Simple baseline, mixed content |
| Recursive | Split by paragraphs → sentences → words | Structured text (docs, articles) |
| Semantic | Split at topic/meaning boundaries | High-quality retrieval, variable length ok |
| Document-aware | Split by markdown headers, PDF sections | Structured documents |

**Chunk size tradeoffs:**
- Smaller chunks (128–256 tokens): more precise retrieval, less context per chunk
- Larger chunks (512–1024 tokens): more context, noisier retrieval

**Overlap:** include N tokens from previous chunk to avoid splitting mid-sentence or mid-concept.

## Embedding & Indexing

1. Embed each chunk → dense vector
2. Store in vector database with metadata (source, section, page, etc.)

**Vector database options:**
| DB | Notes |
|----|-------|
| Pinecone | Managed, easy to start |
| Weaviate | Open source, multimodal |
| Qdrant | Open source, fast, Rust |
| pgvector | Postgres extension — simple, good enough for many use cases |
| Chroma | Lightweight, good for local dev |

**HNSW index:** hierarchical navigable small world graph — approximate nearest neighbor search, O(log n) query time. Used by most vector DBs.

## Retrieval

**Dense retrieval:** embed query, find nearest vectors by cosine similarity — semantic match  
**Sparse retrieval (BM25):** keyword-based, TF-IDF family — exact match, handles rare terms well  
**Hybrid:** combine dense + sparse scores — best of both, usually wins in benchmarks

**Top-K retrieval:** retrieve K most similar chunks (K=5–20 typical)

## Re-ranking

Re-ranking happens after retrieval — take top-K candidates and re-score with a more powerful model.

**Cross-encoders:** takes (query, chunk) pair as input → more accurate than bi-encoder but slower  
**LLM-based re-ranking:** ask the LLM to judge relevance — expensive but powerful

**When to add re-ranking:** when retrieval quality is a bottleneck and you can afford the latency.

## Query Transformations

**HyDE (Hypothetical Document Embeddings):** generate a hypothetical answer, embed that, retrieve based on it — improves retrieval for question-answering  
**Query expansion:** generate multiple phrasings of the query, retrieve for each, merge results  
**Step-back prompting:** ask a more general question first to retrieve broader context

## Common Failure Modes

- **Bad chunking:** splits semantic units → incomplete context retrieved
- **Wrong embedding model:** model not trained for your domain or language
- **Retrieval without re-ranking:** noisy chunks pollute the LLM's context
- **Context window overload:** too many chunks → LLM loses focus (lost-in-the-middle problem)
- **Missing metadata filtering:** retrieve from wrong documents (e.g., wrong tenant, wrong date range)
