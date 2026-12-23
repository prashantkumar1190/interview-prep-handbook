---
id: sd-case-studies-search-engine
title: Search Engine (Google / Elasticsearch)
slug: /system-design/case-studies/search-engine
track: system-design
prerequisites: []
minutes: 8
tags: []
---

# Search Engine (Google / Elasticsearch)

## Requirements

**Functional:**
- Crawl and index web pages (or documents)
- Full-text search with ranking by relevance
- Support phrase queries, boolean operators, filters
- Return results in < 500ms
- Spell correction / "Did you mean?"
- Personalized results (logged-in users)

**Non-functional:**
- Index 50B web pages (Google scale)
- 60K search queries/sec globally
- Results reflect newly crawled pages within hours
- High availability (search must work even if indexing is delayed)

## Scale Estimation

| Metric | Value |
|---|---|
| Total indexed pages | 50B |
| Avg page size (extracted text) | 10 KB |
| Total index size | 500 TB (compressed) |
| Queries/sec | 60K globally |
| Indexing throughput | 100M pages/day (new + updated) |
| Query P99 | <500ms |

## Architecture Diagram

```mermaid
flowchart TD
    CP["Crawl Pipeline\nWeb Crawler → URL Frontier\n→ Fetcher → HTML Parser"]
    DP["Document Processor\n- HTML stripping\n- Tokenization + stemming\n- PageRank computation (Spark)\n- Anchor text extraction"]
    IS["Index Service\nSharded Inverted Index\nterm → doc_id, tf, positions"]
    QS["Query Service\nparse → rewrite → scatter/gather\n→ rank (TF-IDF + PageRank + signals)"]
    RC["Result Cache\nRedis — 5-min TTL\nPopular queries served from cache"]

    CP -->|"raw documents"| DP
    DP -->|"inverted index segments"| IS
    IS --> QS
    QS --> RC

    style CP fill:#4A90D9,color:#fff
    style DP fill:#9B59B6,color:#fff
    style IS fill:#27AE60,color:#fff
    style QS fill:#9B59B6,color:#fff
    style RC fill:#F39C12,color:#fff
```

### Key Design Decisions

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Index data structure | Inverted index (term → posting list) | Forward index (doc → terms) | Inverted: fast lookup "which docs contain this word"; forward: used for doc updates but not query answering |
| Ranking | TF-IDF × PageRank × query-match signals | BM25 alone | TF-IDF: term frequency importance; PageRank: link authority; signal combination beats any single metric |
| Index sharding | Term-based sharding (all docs with term X on shard N) | Doc-based sharding (all terms of doc X on shard N) | Term-based: single shard answers term lookup; doc-based: scatter-gather all shards per query = slower |
| Query parallelism | Scatter-gather: broadcast query → all index shards → merge | Sequential shard scan | Scatter-gather: P99 = max(shard latency) ≈ 50ms; sequential: 50 shards × 10ms = 500ms |
| Index freshness | Near-real-time indexing via Kafka delta pipeline | Full index rebuild | Full rebuild daily (OK for Wikipedia); delta pipeline needed for web crawl where freshness matters |

### Numbers to Remember

- **50B pages × 10 KB text = 500 TB** raw; compressed inverted index ~50 TB
- **Posting list** per term: sorted list of (doc_id, tf, position[]) — billions of entries for common words ("the")
- **60K QPS** globally → ~15K per region (us-east, eu-west, ap-southeast, us-west)
- **Stop words** ("the", "a", "is") excluded from index — reduce index size 30%+
- **Top query cache hit rate:** ~80% (top 10K queries repeat frequently)

### Interview Talking Points

1. **"What is an inverted index?"**
   → Maps each term to a posting list: all document IDs containing that term. Example: `"python"` → `[doc_1 (tf=3, pos=[12,45,67]), doc_7 (tf=1, pos=[3]), ...]`. To answer "python tutorial": intersect posting lists for "python" and "tutorial" → docs containing both.

2. **"How does TF-IDF ranking work?"**
   → TF (term frequency): how often the term appears in the document. IDF (inverse document frequency): log(N/df) where df = num docs containing the term. Rare terms (high IDF) are more discriminating. Score = TF × IDF. BM25 is a modern improvement with term frequency saturation.

3. **"How does PageRank work at high level?"**
   → Each page gets a score = sum of (PageRank of linking pages / num links on that page). Iterated until convergence. Intuition: a page linked by many authoritative pages is itself authoritative. Computed offline on the entire web graph via Spark/MapReduce.

4. **"How do you handle phrase queries ('machine learning')?"**
   → Positional index: posting list stores positions, not just doc_id. To match phrase: find docs containing both terms AND where position("learning") = position("machine") + 1.

5. **"How do you keep the index fresh as new pages are crawled?"**
   → Delta pipeline: new/updated documents → Kafka → real-time indexer updates posting lists. Full index merge runs nightly (like Elasticsearch segment merge). Two-layer: in-memory "live" segment + on-disk "stable" segment; query merges both.

### API Design

```
Search:
  GET /api/v1/search
    ?q=machine+learning+tutorial
    &page=1&results_per_page=10
    &lang=en&region=US
    &safe_search=moderate
    200: { "query": "machine learning tutorial",
           "total_results": 4200000000,
           "results": [
             { "url": "https://...", "title": "...",
               "snippet": "...highlighted text with <em>keywords</em>...",
               "domain": "example.com",
               "rank_score": 0.94 }
           ],
           "suggestions": { "did_you_mean": "machine learning tutorials",
                            "related_searches": ["deep learning", "AI tutorial"] },
           "search_time_ms": 123 }

Typeahead (see case study 07):
  GET /api/v1/suggest?q=mach&limit=5
    200: { "suggestions": ["machine learning", "macos", "machine translation"] }

Index management (admin):
  POST /admin/index/submit          (submit URL for indexing)
    Body: { "url": "https://..." }
  DELETE /admin/index/remove        (remove URL from index — DMCA)
    Body: { "url": "https://...", "reason": "dmca" }
  GET /admin/index/status?url=...   (is this URL indexed? when?)
```

### Failure Scenarios

```
Index Shard DOWN (1 of N)
  → Query service excludes downed shard from scatter-gather
  → Results degrade (some documents missing) but query returns
  → Each shard has 2 replicas; leader election → replica takes over
  → Alert: when any shard is in degraded state

Query Service DOWN (1 region)
  → GeoDNS fails over to next-nearest region (adds latency, not outage)
  → Regional query caches (Redis) absorb popular queries even without index

Indexer DOWN (crawl pipeline)
  → Index goes stale; existing results still served
  → Alert: when index freshness > 24hrs (crawl SLO breach)
  → Kafka retains events; indexer replays from last committed offset on recovery

PageRank Computation DELAYED (Spark job)
  → Use previous day's PageRank scores (slow to change anyway)
  → Acceptable; PageRank updates weekly for most of the web
```

### Scaling Strategy

```
PHASE 1: 1M documents (small corpus — Wikipedia scale)
  → Elasticsearch single-node or small cluster (3 nodes)
  → TF-IDF ranking; no PageRank needed
  → Single region; Redis query cache

PHASE 2: 1B documents
  → Elasticsearch: 50 shards × 2 replicas; 100 nodes
  → Offline PageRank Spark job (weekly)
  → 3 geographic regions (us-east, eu-west, ap-southeast) with local index copies
  → Typeahead: separate trie service (case study 07)

PHASE 3: Google scale (50B+ documents)
  → Custom distributed index (Bigtable-like) — Elasticsearch doesn't scale this far
  → Thousands of index shards; dedicated serving machines
  → Real-time index updates (Kafka delta pipeline) + daily merge
  → ML ranking: BERT-based query understanding, neural re-ranking (MUM)
  → Personalization: blend user signals with global ranking
```

### Flow Summary

```
INDEXING:
  Web Crawler → fetches page HTML → Kafka
  → Document Processor: strip HTML → tokenize → stem → extract anchors
  → Inverted Index Builder: for each token → update posting list (doc_id, tf, positions)
  → Offline: PageRank job on link graph (weekly Spark)
  → Index shards updated incrementally; stable segments merged nightly

QUERY:
  User: "machine learning tutorial"
  → Check Redis query cache (5-min TTL) → HIT: return immediately
  → Query Parser: tokenize → "machine", "learning", "tutorial" (remove stop words)
  → Spell check: "maching" → did you mean "machine"?
  → Scatter to all index shards in parallel:
      Each shard: intersect posting lists → compute TF-IDF × PageRank → top-10 candidates
  → Gather: merge top-10 from all shards → global re-rank by combined score
  → Snippet generation: extract highlighted context around matched terms
  → Cache result in Redis → return to user
```

---

## Deep Dives

### 1. Inverted Index Construction

```python
from collections import defaultdict
import math

def build_inverted_index(documents: list[dict]) -> dict:
    # documents: [{"id": 1, "text": "machine learning tutorial"}, ...]
    index = defaultdict(list)   # term → [PostingEntry, ...]
    doc_freq = defaultdict(int)

    for doc in documents:
        tokens = tokenize(doc["text"])         # ["machine", "learning", "tutorial"]
        tf = Counter(tokens)
        positions = defaultdict(list)
        for i, token in enumerate(tokens):
            positions[token].append(i)

        for token, freq in tf.items():
            index[token].append({
                "doc_id": doc["id"],
                "tf": freq,
                "positions": positions[token]
            })
            doc_freq[token] += 1

    return index, doc_freq

def score(term: str, doc_id: int, tf: int, doc_freq: int, N: int) -> float:
    idf = math.log(N / doc_freq)
    return tf * idf  # TF-IDF score
```

### 2. BM25 (Modern TF-IDF)

```
BM25 score = Σ(terms t in query):
  IDF(t) × (tf(t,d) × (k₁+1)) / (tf(t,d) + k₁ × (1 - b + b × |d|/avgdl))

k₁ = 1.2  (term frequency saturation; prevents single-term dominance)
b   = 0.75 (length normalization; penalizes very long documents)
avgdl = average document length in corpus
|d|  = current document length

Improvement over TF-IDF: TF saturates (diminishing returns for high-frequency terms)
```
