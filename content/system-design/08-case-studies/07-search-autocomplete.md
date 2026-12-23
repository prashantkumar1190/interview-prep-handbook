---
id: sd-case-studies-search-autocomplete
title: Search Autocomplete
slug: /system-design/case-studies/search-autocomplete
track: system-design
prerequisites: []
minutes: 15
tags: []
---

# Search Autocomplete

> **Interview Prompt:** "Design the autocomplete (typeahead) suggestion system for a search engine."

---

## Requirements

### Functional Requirements
- As user types, return top K (e.g., 5) query completions in < 100ms
- Suggestions ranked by historical query frequency
- Updated daily based on new search logs
- Support for prefix matching ("inter" → "internet", "interface", "interview")

### Non-Functional Requirements
- **Scale:** Google-scale — 10M active users; 20 keystrokes/search × 5 searches/day × 10M users = 1B requests/day
- **Latency:** < 100ms (p99) — user is waiting as they type
- **Availability:** 99.99% — a slow autocomplete breaks the search experience
- **Freshness:** suggestions updated within 24 hours of new trends

---

## Scale Estimation

| Metric | Calculation | Result |
|---|---|---|
| Autocomplete requests/day | 1B | 1B |
| Requests/sec | 1B / 86,400 | ~11,500 |
| Unique queries to store | Top 1M (cover 80% of traffic) | 1M |
| Trie memory | 1M queries × avg 10 chars × 20 bytes/node | ~200 MB |
| CDN cache hit rate | Prefixes cached at edge | ~95% |

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    subgraph OFFLINE["OFFLINE PIPELINE (daily batch)"]
        direction LR
        QL[("<b>Query Logs</b><br/><small>HDFS / S3<br/>~1B events/day<br/>Fields: user_id, query, timestamp<br/>Partitioned by date</small>")] --> FC["<b>Frequency Counter</b><br/><small>MapReduce / Spark job<br/>Group by query → count<br/>Filter top 1M (cover 80% traffic)<br/>Runs: hourly or daily</small>"]
        FC --> TB["<b>Trie Builder</b><br/><small>Insert queries by frequency<br/>Precompute top-K at EVERY node<br/>(so serving never traverses subtree)<br/>O(n × prefix_len) build time</small>"]
        TB --> TS[("<b>Trie Store</b><br/><small>Serialized ~200 MB<br/>Redis HASH or S3 file<br/>Blue-green swap: build new → atomic swap<br/>Zero-downtime deployment</small>")]
    end
    subgraph TRIE["TRIE STRUCTURE (top-K precomputed at each node)"]
        I["<b>node 'i'</b><br/><small>topK: iphone·instagram·india<br/>Lookup: O(1) for top-K here</small>"]
        IN["<b>node 'in'</b><br/><small>topK: instagram·india·intel<br/>Subset of parent's top-K</small>"]
        INT["<b>node 'int'</b><br/><small>topK: instagram·intel·interest</small>"]
        INTE["<b>node 'inter'</b><br/><small>topK: interest·interface·internet<br/>Return these on prefix='inter'</small>"]
        I --> IN --> INT --> INTE
    end
    subgraph ONLINE["ONLINE QUERY FLOW"]
        direction LR
        U(["<b>User types prefix</b><br/><small>Debounced 50ms<br/>GET /autocomplete?q=inter</small>"]) --> CDN{"<b>CDN Edge Cache</b><br/><small>Key: ?q={prefix}<br/>~95% hit rate for top 1K prefixes<br/>TTL: 10 min · Cache-Control header<br/>CDN hit: ~5ms</small>"}
        CDN -->|HIT ~5ms| SUGG(["<b>Return top-K suggestions</b><br/><small>JSON: [{text, score}, ...]<br/>Source: 'cache' or 'trie'</small>"])
        CDN -->|MISS| ACS["<b>Autocomplete Service</b><br/><small>In-memory trie (200 MB per instance)<br/>O(prefix_len) lookup — walk chars<br/>Return precomputed top-K at final node<br/>5 stateless instances · LB routes</small>"]
        ACS --> SUGG
    end
    TS --> ACS
    style QL fill:#dcfce7,stroke:#22c55e
    style FC fill:#f3e8ff,stroke:#9333ea
    style TB fill:#f3e8ff,stroke:#9333ea
    style TS fill:#fef9c3,stroke:#eab308
    style CDN fill:#e0e7ff,stroke:#6366f1
    style ACS fill:#f3e8ff,stroke:#9333ea
    style U fill:#dbeafe,stroke:#3b82f6
    style SUGG fill:#dcfce7,stroke:#22c55e
```

### Key Design Decisions

| Component | Chosen | Why | Rejected |
|-----------|--------|-----|----------|
| Data structure | Trie with **precomputed top-K at each node** | O(prefix_len) lookup; top-K is instant (no subtree traversal during serving) | Hash map: prefix explosion — every substring needs its own entry; Inverted index: too slow for sub-50ms |
| Top-K precomputation | Offline (not at serve time) | Read is O(1) at any node; zero compute during serving | Compute on-the-fly: traverse entire subtree for each keypress → O(subtree_size), too slow at scale |
| Update pipeline | Offline batch (hourly/daily) | Avoids hot writes to trie; aggregates log noise; stable suggestions | Real-time per-query update: massive write amplification + distributed locking nightmare |
| Serving storage | In-memory (each service instance) | <1ms lookup; zero network hop | Redis: 1–2ms + network; acceptable, but in-memory is strictly faster |
| Edge caching | CDN for popular prefixes | "s", "se", "sea" queried millions of times/sec globally; cache = free scale | No CDN: all queries hit Autocomplete Service; linear cost with users |
| Trending updates | Kafka → incremental trie update | Low-latency trending without full rebuild downtime | Full rebuild every hour: expensive; serving gap during rebuild |

### Numbers to Remember

- **Trie lookup cost**: O(length of prefix) — for "inter" = **5 operations**
- **Top-K per node**: precompute top **5–10** suggestions (store frequency + string)
- **Offline pipeline cadence**: every **1 hour** (or daily for full rebuild)
- **CDN cache hit rate**: ~**95%** for top 1,000 prefixes (power law — a few prefixes get most traffic)
- **Autocomplete latency SLA**: <**50ms** end-to-end (CDN hit: ~5ms, service hit: ~20ms)
- **Trie size for 100M unique queries**: ~**2 GB** serialized (fits comfortably in memory)

### Interview Talking Points

- **"Why not a simple hash map of prefix → suggestions?"** — You'd need every possible prefix as a key. For 100M queries with avg 8 chars = 800M entries. A trie **shares prefixes** — "search", "searching", "searches" all share the `s-e-a-r-c-h` path. Drastically more memory-efficient.
- **"How do you update the trie without downtime?"** — Blue-green trie deployment. Build a new trie offline (Spark job), serialize it, deploy to a staging slot. Atomic swap: each service instance loads the new version and swaps the in-memory pointer. Zero downtime.
- **"What about personalization?"** — Add a personalization re-ranking layer on top: take the global top-5, then re-rank based on user's search history (fetched from a user profile service). Personal boosts applied post-trie-lookup at query time.
- **"How does CDN caching work for autocomplete?"** — Each prefix is a cache key: `GET /autocomplete?q=inter` → response cached at CDN edge. TTL: 1–5 min. Works because global top suggestions change slowly; not per-user.
- **"What about typo tolerance?"** — Out of scope for basic design. Advanced: add a BK-tree for fuzzy matching, or a symspell layer. Or use edit-distance post-lookup to surface near-matches if the prefix has zero completions.

### API Design

```
GET /api/v1/autocomplete?q=inter&limit=5&lang=en
  200: {
    "suggestions": [
      { "text": "interesting facts", "score": 0.98 },
      { "text": "interface design", "score": 0.91 },
      { "text": "internet speed test", "score": 0.87 }
    ],
    "source": "cache" | "trie" | "fallback",
    "latency_ms": 12
  }
  Cache-Control: max-age=300   (CDN caches each prefix for 5 min)
  
  Empty q → 400 Bad Request
  q < 2 chars → return [] (too short to be useful)

POST /api/v1/search/log    [internal; fires when user submits a search]
  Body: { "query": "interesting facts", "user_id"?: "u_abc", "results_clicked": 2, "ts": 1735000000 }
  204: (async; feeds the offline frequency-counting pipeline)

GET /api/v1/trending?limit=10&region=US
  200: { "queries": ["AI tools 2025", "Super Bowl", "iPhone 17"] }
  Cache-Control: max-age=60

Admin:
  POST /api/v1/admin/trie/rebuild   (trigger offline pipeline rebuild manually)
  GET  /api/v1/admin/trie/stats
  200: { "node_count": 1234567, "memory_mb": 1890, "last_updated_at": "2024-01-14T06:00:00Z" }
```

### Failure Scenarios

```
Autocomplete Service DOWN (one instance)
  → LB routes to other instances; zero user impact (stateless)
  → Trie is loaded in-memory per instance; restart reloads from Redis (~10s)

In-Memory Trie OOM / Corrupted
  → K8s OOM killer restarts the pod
  → Reloads trie from pre-serialized Redis key on startup in ~10s
  → Fallback during reload: return 0 suggestions (empty []); search box still functional

CDN Cache Miss Storm (after trie update + CDN invalidation)
  → All cached prefix keys invalidated simultaneously → all requests hit service
  → Mitigation A: staggered invalidation (10% of keys/min, not all at once)
  → Mitigation B: versioned cache keys (/autocomplete?q=inter&v=42) — CDN never invalidates;
    just updates the version parameter clients use; old version still serves briefly

Offline Pipeline DELAYED (Spark job late or failed)
  → Suggestions become stale (older frequencies)
  → Real-time Kafka layer compensates for trending topics
  → Users see yesterday's top-K instead of today's — acceptable degradation
  → Alert: if last pipeline run > 2h ago

Search Log Service DOWN
  → Autocomplete still works (independent of logs)
  → Log events buffered locally in Kafka; retry handles eventual delivery
  → No data loss; analytics lag only
```

### Scaling Strategy

```
PHASE 1: 10M users, 1K queries/sec
  → 5 Autocomplete Service instances (each with in-memory trie, ~2 GB)
  → CDN handles top 1,000 prefixes (~95% of traffic at this scale)
  → Offline pipeline: hourly Spark job

PHASE 2: 100M users, 50K queries/sec
  → 50 Autocomplete Service instances
  → CDN hit rate rises to ~98% (more users → more repeat prefixes)
  → Split trie by language (en, es, de) → smaller per-instance memory footprint
  → Real-time Kafka layer: trending updates every 5 min

PHASE 3: 1B users, 500K queries/sec
  → Personalized autocomplete layer: global top-5 re-ranked by user's search history
  → Regional trie deployment (US queries differ from IN queries differ from DE)
  → ML scoring model (CTR-weighted suggestions instead of pure frequency)
  → Incremental trie updates every 5 min (instead of hourly rebuild)
```

### Flow Summary

```mermaid
flowchart LR
    subgraph OFFLINE["Offline pipeline (daily batch)"]
        SL[("<b>Search Logs</b><br/><small>HDFS / S3<br/>1B events/day<br/>Fields: query, user_id, ts</small>")] --> SP["<b>MapReduce / Spark</b><br/><small>Group by query → count<br/>Filter top 1M queries<br/>Covers 80% of traffic</small>"]
        SP -->|Top-K per prefix| TB["<b>Trie Build</b><br/><small>Insert by frequency<br/>Precompute top-K at each node<br/>Serialize → 200 MB</small>"]
        TB --> TS[("<b>Serialized Trie</b><br/><small>Redis / in-memory<br/>~200 MB per instance<br/>Blue-green swap, zero downtime</small>")]
    end
    subgraph ONLINE["Online path (real-time serving)"]
        U(["<b>User types prefix</b><br/><small>Debounced 50ms<br/>GET ?q=inter</small>"]) --> CDN{"<b>CDN edge cache</b><br/><small>95% hit rate<br/>TTL: 10 min<br/>Cache-Control header</small>"}
        CDN -->|hit ~5ms| RET(["<b>top 5 suggestions</b><br/><small>JSON: [{text, score}]<br/>CDN: ~5ms · service: ~20ms</small>"])
        CDN -->|miss| AG["<b>API Gateway</b><br/><small>Routes to nearest<br/>autocomplete instance<br/>Stateless · LB</small>"]
        AG --> ACS["<b>Autocomplete Service</b><br/><small>In-memory trie (200 MB)<br/>O(prefix_len) walk<br/>Returns precomputed top-K</small>"]
        ACS --> RET
    end
    subgraph TRENDING["Realtime trending"]
        KF[["<b>Kafka</b><br/><small>Current search logs<br/>Real-time stream<br/>~11,500 events/sec</small>"]] --> AGG["<b>Trending Aggregator</b><br/><small>Sliding 30-min window<br/>Top 100 queries<br/>10x baseline = trending</small>"]
        AGG -->|update trie| TS2[("<b>Trie Store</b><br/><small>Receives incremental updates<br/>Merged at query time<br/>Overlay: trending + global</small>")]
    end
    style SL fill:#dcfce7,stroke:#22c55e
    style SP fill:#f3e8ff,stroke:#9333ea
    style TB fill:#f3e8ff,stroke:#9333ea
    style TS fill:#fef9c3,stroke:#eab308
    style U fill:#dbeafe,stroke:#3b82f6
    style CDN fill:#e0e7ff,stroke:#6366f1
    style AG fill:#e0e7ff,stroke:#6366f1
    style ACS fill:#f3e8ff,stroke:#9333ea
    style KF fill:#fee2e2,stroke:#ef4444
    style AGG fill:#f3e8ff,stroke:#9333ea
    style TS2 fill:#fef9c3,stroke:#eab308
```

---

## Deep Dives

### 1. Data Structure — Trie with Precomputed Top-K

A trie stores completions character by character. The key optimization: precompute and cache the top-K suggestions at every node.

```java
class TrieNode {
    Map<Character, TrieNode> children = new HashMap<>();
    List<int[]> topK = new ArrayList<>(); // {freq, queryIndex}
}

class Trie {
    private final TrieNode root = new TrieNode();
    private final int k;
    private final List<String> queries = new ArrayList<>();

    Trie(int k) { this.k = k; }

    void insert(String query, int freq) {
        int queryIdx = queries.size();
        queries.add(query);
        TrieNode node = root;
        for (char ch : query.toCharArray()) {
            node.children.putIfAbsent(ch, new TrieNode());
            node = node.children.get(ch);
            updateTopK(node, freq, queryIdx);
        }
    }

    private void updateTopK(TrieNode node, int freq, int queryIdx) {
        node.topK.removeIf(pair -> pair[1] == queryIdx);
        node.topK.add(new int[]{freq, queryIdx});
        node.topK.sort((a, b) -> b[0] - a[0]);
        if (node.topK.size() > k) node.topK.remove(node.topK.size() - 1);
    }

    List<String> search(String prefix) {
        TrieNode node = root;
        for (char ch : prefix.toCharArray()) {
            if (!node.children.containsKey(ch)) return List.of();
            node = node.children.get(ch);
        }
        return node.topK.stream()
                   .map(pair -> queries.get(pair[1]))
                   .collect(Collectors.toList());
    }
}
```

**Why precompute at every node?**
Without it, a prefix search must traverse all subtree paths to find top-K — O(n) where n = subtree size. With precomputation, search is O(prefix_length) — just walk the prefix chars and return the cached list at the final node.

**Memory tradeoff:** Each node stores K entries × avg query length × 2 bytes ≈ 100 bytes per node. 1M nodes × 100 bytes = 100 MB per trie. Very manageable.

---

### 2. Alternative: Redis Sorted Sets (simpler, less memory-efficient)

```java
// Build:
for (Map.Entry<String, Integer> entry : topQueries.entrySet()) {
    String query = entry.getKey();
    int freq = entry.getValue();
    for (int i = 1; i <= query.length(); i++) {
        String prefix = query.substring(0, i);
        jedis.zadd("autocomplete:" + prefix, freq, query);
        jedis.zremrangeByRank("autocomplete:" + prefix, 0, -(K + 2));
    }
}

// Serve:
List<String> autocomplete(String prefix) {
    return jedis.zrevrange("autocomplete:" + prefix, 0, K - 1);
}
```

**Pros:** Simple, no custom data structure, Redis handles distribution.
**Cons:** One Redis key per prefix. For 1M unique prefixes → 1M keys; each key has overhead. Trie is more memory-efficient for the same data.

**Winner for interview:** Trie (more interesting technically); Redis Sorted Sets (more practical for quick implementation).

---

### 3. Offline Data Pipeline

```
Daily batch job (Spark):

1. Read search logs: (user_id, query, timestamp)
2. Filter: lowercase, remove PII, remove stopwords
3. Normalize: "NYC" → "new york city", strip punctuation
4. Count by query: (query → count)
5. Filter top 1M queries by count (cover 80% of traffic)
6. Build trie with counts
7. Serialize trie to file
8. Push to Redis / in-memory cache on all autocomplete servers

Frequency: daily rebuild (or incremental update every hour for trending queries)
```

**Why not real-time?** A sudden viral search term (e.g., breaking news) could bias suggestions towards transient noise. Daily smoothing filters out one-time spikes unless they're sustained. Trending augmentation (see below) handles genuine viral trends.

---

### 4. Trending Query Augmentation (Real-Time)

```
Search event → Kafka topic: search.queries
                 ↓
         Trending Aggregator (Flink/Spark Streaming)
         - Sliding window: last 30 min, top 100 queries
         - Detect: query has 10x its baseline rate
                 ↓
         Trending overlay (separate Redis key: trending:{prefix})
         
Autocomplete merge:
  results = offline_trie.search(prefix)[:5]
  trending = redis.get(f'trending:{prefix}')[:2]
  return deduplicate(trending + results)[:5]
```

This surfaces "earthquake San Francisco" or "World Cup goal" within minutes without corrupting the daily trie.

---

### 5. CDN and Caching Layer

**Key insight:** Most autocomplete queries are for common prefixes. "a", "am", "ama", "amaz", "amazo", "amazon" are all queried millions of times.

```
CDN cache key: ?q=inter
TTL: 10 minutes (balance freshness with cost)
Cache invalidation: on trie rebuild, purge CDN prefixes with changed top-K

Browser-level cache:
  Client caches last 20 recent prefix results in memory
  "int" result → stores it
  User deletes last char (prefix now "in") → check local cache before API call
```

**Cache hit rate:** With 10M users querying similar prefixes, CDN hit rate for common prefixes is > 95%. This reduces API load from 11,500/sec to ~575/sec.

---

### 6. Personalization (Extension)

```
Base suggestions (global) + user-specific boost:
  user typed "pyt" → global: ["python", "pythagorean", "pythagoras"]
  user is a developer (from history): boost "python"
  
Implementation:
  Autocomplete returns global top 20
  Client-side re-ranks using user's recent search history (stored in localStorage)
  or
  Server-side: fetch user profile from Redis, apply affinity weights, re-rank
```

---

## Data Model

```
Trie (in-memory, serialized to Redis HASH or file):
  Serialized as adjacency list or JSON tree
  
Redis keys:
  autocomplete:{prefix}  → Sorted Set (query → score) [Redis Sorted Sets approach]
  trending:{prefix}      → Sorted Set for trending queries
  
Search logs (Kafka → HDFS → Spark):
  user_id | query | timestamp | session_id
  
PostgreSQL (query metadata):
  queries:
    query    VARCHAR(255) UNIQUE
    count    BIGINT
    updated_at TIMESTAMPTZ
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Data structure | Trie + precomputed top-K | Redis Sorted Sets | Trie: O(prefix) lookup, memory-efficient; Redis: simpler but more keys |
| Update frequency | Daily rebuild + hourly trending | Real-time update | Daily is simpler; trending augmentation covers real-time needs |
| Personalization | Optional overlay | Full personalized trie | Personalized tries are too expensive (one per user); overlay is practical |
| Caching | CDN + browser cache | Server cache only | CDN handles scale; browser cache reduces network calls during typing |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What's the scale — Google Search or a site-specific search box?
2. Do we need personalization, or global suggestions only?
3. How fresh must suggestions be — real-time, hourly, daily?
4. Support for multi-language / Unicode?
5. What's K — how many suggestions to return?
6. Do we need to filter profanity or inappropriate suggestions?

### Expect from the interviewer (they will probe these)

1. **"Why precompute top-K at every node?"** → Without it, search is O(subtree size); with it, O(prefix length) — only walk the prefix
2. **"How do you update the trie when new data arrives?"** → Daily rebuild from logs; for real-time trending, maintain a separate trending overlay and merge at query time
3. **"How do you handle the CDN caching?"** → Cache by prefix string with 10-minute TTL; common prefixes have > 95% hit rate; invalidate on significant trie change
4. **"Walk me through the offline pipeline."** → Spark job over daily search logs; normalize queries; count frequencies; keep top 1M; build trie with precomputed top-K at each node; serialize and push to servers
5. **"What if a query suddenly trends (breaking news)?"** → Kafka stream of real-time searches → sliding window top 100 → trending overlay merged at query time
6. **"How do you scale the autocomplete service?"** → Stateless servers each holding full in-memory trie; load balancer routes requests; trie fits in 200 MB RAM; shard by prefix if needed
7. **"What's the memory size of the trie?"** → 1M queries × avg 10 nodes × 100 bytes/node = 1 GB; can shard by first character (26 shards × 40 MB) if needed
8. **"How do you handle typos?"** → Fuzzy matching adds complexity; simpler: pre-build trie with common misspellings as aliases; or: edit-distance-based candidates as a fallback when prefix returns no results
9. **"Should suggestions be personalized?"** → Global trie covers 80% of value; for personalization, fetch user's recent search history from Redis and boost matching suggestions
10. **"Why not just use Elasticsearch?"** → ES full-text search adds latency (network call + query parsing); in-memory trie is faster; but ES's `prefix` query is a viable interview answer if you explain the latency tradeoff

### Design variants

- **"Make it real-time (suggestions change as you type with zero rebuild lag)"** → Kafka consumer updates trie incrementally; use an A/B swap: build new trie in background, atomically swap pointer on completion — zero downtime
- **"Support multilingual autocomplete (emoji, CJK)"** → Trie works on UTF-8 characters; normalize to Unicode NFC before insertion; CJK characters each map to a trie node character
- **"Suggest entire phrases, not just completions"** → N-gram model: index bigrams and trigrams as prefixes; "how to" → "how to cook pasta" (3-gram match); same trie structure, more entries

