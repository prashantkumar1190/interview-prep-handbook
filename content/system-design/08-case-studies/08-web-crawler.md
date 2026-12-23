---
id: sd-case-studies-web-crawler
title: Web Crawler
slug: /system-design/case-studies/web-crawler
track: system-design
prerequisites: []
minutes: 15
tags: []
---

# Web Crawler

> **Interview Prompt:** "Design a scalable web crawler for a search engine."

---

## Requirements

### Functional Requirements
- Start from seed URLs, fetch pages, extract links, follow them
- Store crawled content (HTML) for downstream indexing
- Respect robots.txt and crawl-delay directives
- Avoid re-crawling the same URL in the same cycle
- Prioritize high-value content (high PageRank domains, fresh content)

### Non-Functional Requirements
- **Scale:** 50B pages on the web; crawl 1B pages/day
- **Throughput:** 1B / 86,400 = ~11,500 pages/sec
- **Storage:** avg page 100 KB × 1B pages = 100 TB/day raw HTML
- **Politeness:** max 1 request per domain per second (avoid overloading any site)
- **Deduplication:** avoid crawling the same page twice in a cycle

---

## Scale Estimation

| Metric | Calculation | Result |
|---|---|---|
| Pages/day | 1B target | 1B |
| Pages/sec | 1B / 86,400 | ~11,500 |
| Storage/day (HTML) | 1B × 100 KB | 100 TB |
| Unique URLs to track | 50B total web | 50B |
| Bloom filter size | 50B × 10 bits | 500 Gb → 60 GB RAM |
| Workers | 11,500 pages/sec / 100 pages/sec per worker | ~115 worker nodes |

---

## High-Level Architecture

### Architecture Diagram

```mermaid
flowchart TD
    SEED(["<b>Seed URLs</b><br/><small>Bootstrap list of high-value domains<br/>Wikipedia, news sites, .gov domains<br/>Restarted periodically</small>"]) --> UF["<b>URL Frontier</b><br/><small>Front queue: priority-based (PageRank)<br/>Back queue: 1 queue per domain<br/>Enforces crawl-delay (1 req/sec/domain)<br/>Holds 10–100M queued URLs</small>"]
    UF --> FW["<b>Fetcher Workers</b><br/><small>115+ stateless nodes<br/>GET + store HTML to S3, then ACK<br/>DNS cache TTL: 10 min (reduces DNS calls)<br/>Respects robots.txt + Crawl-Delay</small>"]
    FW --> S3[("<b>Raw HTML Store</b><br/><small>S3 object storage<br/>100 TB/day at 1B pages × 100 KB<br/>S3 event triggers downstream<br/>Key: sha256(url)</small>")]
    S3 --> LE["<b>Link Extractor</b><br/><small>Parse all href= from HTML<br/>Normalize URLs (lowercase, remove fragments)<br/>Filter: same scheme, skip mailto/tel</small>"]
    S3 --> CI["<b>Content Indexer</b><br/><small>Extract: title, body, metadata<br/>Build inverted index for search<br/>Runs async, decoupled from crawl</small>"]
    LE --> DF{"<b>URL Dedup Filter</b><br/><small>Bloom Filter (not hash set)<br/>1B URLs × ~9.6 bits = 1.14 GB RAM<br/>~1% false positives (acceptable)<br/>O(1) check per URL</small>"}
    DF -->|NEW URL| UF
    DF -->|SEEN URL| DROP(["<b>Discard</b><br/><small>~1% FP: skip 1% of real new URLs<br/>Known tradeoff: memory vs completeness</small>"])
    style SEED fill:#dbeafe,stroke:#3b82f6
    style UF fill:#e0e7ff,stroke:#6366f1
    style FW fill:#f3e8ff,stroke:#9333ea
    style S3 fill:#dcfce7,stroke:#22c55e
    style LE fill:#f3e8ff,stroke:#9333ea
    style CI fill:#f3e8ff,stroke:#9333ea
    style DF fill:#fef9c3,stroke:#eab308
    style DROP fill:#fee2e2,stroke:#ef4444
```

### Key Design Decisions

| Component | Chosen | Why | Rejected |
|-----------|--------|-----|----------|
| URL dedup | **Bloom filter** | O(1) check; fixed memory regardless of URL count; ~1% false positives acceptable (miss some URLs) | Hash set: O(N) memory — 1B URLs × 40 bytes = 40 GB; DB lookup: too slow per URL (ms per check) |
| URL scheduling | Two-tier queue (Front by priority + Back per domain) | Ensures important pages crawled first; per-domain queues enforce crawl-delay; prevents hammering one domain | Simple FIFO: no priority; could IP-ban yourself by hammering one site |
| Politeness | robots.txt + Crawl-delay per domain | Legal/ethical requirement; prevents IP bans; respects server load | Ignore robots.txt: legal risk, IP bans, possible legal action |
| HTML storage | S3 (object storage) | Cheap; durable; decouples fetching from parsing; async trigger via S3 events | Local disk: doesn't survive fetcher restart; DB: too expensive for raw HTML blobs |
| Fetcher design | Stateless workers | Horizontally scalable; any worker handles any URL; crash = just restart one worker | Stateful fetchers: scale harder; crash → lose in-flight work |
| DNS caching | Local TTL 10 min per fetcher | 1B pages → 1B DNS lookups without cache; DNS resolver becomes bottleneck | No cache: DNS lookup per URL = 10–50ms overhead per page; overwhelms DNS infrastructure |

### Numbers to Remember

- **Bloom filter for 1B URLs at 1% FP rate**: ~**1.14 GB** (formula: `m = -n × ln(p) / ln(2)² ≈ 9.59 bits/item`)
- **False positive impact**: ~1% of URLs incorrectly marked "seen" → miss re-crawling → acceptable (not a correctness requirement)
- **Fetcher fleet target**: **115+ workers** at ~1 req/sec per domain = billions of pages/month
- **DNS cache TTL**: **10 minutes** (balances freshness vs DNS load)
- **Default crawl-delay**: **1 second** between requests to same domain if robots.txt doesn't specify
- **URL Frontier capacity**: hold **10–100M queued URLs** in memory + overflow to disk/DB

### Interview Talking Points

- **"Why Bloom filter instead of a hash set?"** — At 1B URLs, a hash set needs ~40 GB of memory. A Bloom filter needs ~1.14 GB. The tradeoff: ~1% false positives — we might skip a URL we haven't actually crawled. That's acceptable. Missing 1% of content is far better than running out of memory.
- **"What does a Bloom filter false positive mean here?"** — We think we've seen a URL we haven't. We skip crawling it. It never gets indexed. The 1% miss rate is a known, deliberate design tradeoff — not a bug.
- **"How does the URL Frontier enforce politeness?"** — Two-stage: (1) Front queue assigns priority scores. (2) Back queue per domain with a scheduler. A worker picks a URL only when its domain's minimum crawl-delay has elapsed. Prevents flooding any single server.
- **"What if a fetcher crashes mid-crawl?"** — Fetchers ACK to the Frontier **only after** successfully storing HTML to S3. If the fetcher crashes before ACK, the URL stays in the queue and gets retried by another worker. S3 write is idempotent (same URL → same key; overwrite is fine).
- **"How do you handle JavaScript-rendered pages?"** — Run headless Chrome (Puppeteer) for JS-heavy pages. Much slower (~3–10s vs ~200ms); run as a separate worker pool for selected high-value domains. Most content (news, Wikipedia, e-commerce) is server-rendered.

### API Design

```
(Crawler is a backend system — these are operator/admin APIs)

POST /api/v1/crawl/seeds
  Body: { "urls": ["https://example.com/", "https://news.ycombinator.com/"], "priority": "HIGH" }
  201: { "enqueued": 2, "frontier_size": 15823043 }

GET /api/v1/crawl/url/status?url={encoded_url}
  200: {
    "url": "https://example.com/",
    "status": "crawled",    // "queued" | "crawling" | "crawled" | "error" | "blocked_by_robots"
    "last_crawled_at": "2024-01-14T10:00:00Z",
    "next_crawl_at": "2024-01-21T10:00:00Z",
    "http_status": 200,
    "content_hash": "sha256:abc123"
  }

POST /api/v1/crawl/domain/{domain}/pause
  Body: { "reason": "IP blocked", "resume_at": "2024-01-15T00:00:00Z" }
  204: (domain paused; all queued URLs for domain held)

DELETE /api/v1/crawl/domain/{domain}
  204: (remove all queued URLs for domain; stop crawling it)

GET /api/v1/crawl/stats
  200: {
    "frontier_size": 15823043,
    "urls_crawled_today": 823041,
    "active_fetchers": 112,
    "bloom_filter_size_bytes": 1140000000,
    "avg_crawl_rate_per_sec": 9512
  }
```

### Failure Scenarios

```
Fetcher Worker DOWN (1 of 115 nodes)
  → LB stops routing to it; other workers absorb load (~<1% capacity loss)
  → K8s restarts pod; worker rejoins pool in <30s
  → In-flight URL is not ACKed → returns to frontier queue for retry; crawled twice at worst

URL Frontier Service DOWN
  → Fetchers drain their local URL buffer (holds ~100 URLs each), then stop
  → Frontier is Kafka-backed; recover by replaying from last committed offset
  → Brief downtime = crawl rate drops to 0; no URL loss

Bloom Filter (Redis) DOWN
  → Cannot check if URL already seen
  → Fallback: skip Bloom check; allow URL through (risk re-crawling some URLs)
  → OR: fail closed; hold URL in queue until Redis recovers (no re-crawl risk)
  → Redis Cluster: single shard failure = only URLs hashed to that shard affected
  → Full loss: rebuild from crawled_urls table in DB (expensive but rare)

S3 (HTML Storage) DOWN
  → Fetchers fail to store HTML; ACK not sent; URL returns to frontier for retry
  → S3 multi-AZ is 99.999% durable; true outage is extremely rare
  → Backpressure: fetcher rate drops automatically when S3 write failures spike

Domain IP Banning
  → Domain detects crawler and bans our IP
  → Symptoms: 403, 429, or empty responses from that domain
  → Response: exponential crawl-delay; mark domain as "cautious" (1 req/hour)
  → Mitigation: rotate IPs (NAT gateway pool); always respect robots.txt; honor Crawl-delay
```

### Scaling Strategy

```
PHASE 1: 10M pages/day
  → 10 Fetcher workers
  → Single URL Frontier (Redis priority queue)
  → Bloom filter: ~11 MB for 10M URLs at 1% FP rate
  → Single Kafka cluster (3 brokers)

PHASE 2: 1B pages/day
  → 115+ Fetcher workers (stateless; add pods)
  → Sharded URL Frontier by domain hash → 8 Frontier Service instances
  → Bloom filter: 1.14 GB for 1B URLs (single Redis node with AOF persistence)
  → DNS cache: local per-fetcher with 10 min TTL (reduces DNS lookups by ~99%)
  → HTML parsing: async, event-driven from S3 notifications (not synchronous)

PHASE 3: 100B pages (Googlebot scale)
  → Thousands of fetcher workers across multiple data centers
  → Geographic crawling: US DCs crawl US sites; EU DCs crawl EU sites (latency + legal)
  → Distributed Bloom filter: consistent-hash sharded across 100+ Redis nodes
  → Content-hash dedup: skip re-indexing pages whose content hash hasn't changed
  → Prioritization ML model: predict page freshness score to schedule re-crawls efficiently
```

### Flow Summary

```mermaid
flowchart TD
    SEED([Seed URLs]) --> UF["URL Frontier
priority queue · politeness scheduler"]
    UF --> FW["Fetcher Worker Fleet
115+ nodes"]
    FW --> S3[("HTML Storage S3")]
    FW -.->|DNS Cache TTL 10min| DNS[("DNS Cache")]
    S3 --> HP["HTML Parser"]
    HP --> LE["Link Extractor"]
    HP --> CE["Content Extractor"]
    CE --> IDX["Indexing Pipeline"]
    LE --> UN["URL Normalizer
Bloom Filter Dedup"]
    UN -->|new URLs| UF
    style SEED fill:#dbeafe,stroke:#3b82f6
    style UF fill:#e0e7ff,stroke:#6366f1
    style FW fill:#f3e8ff,stroke:#9333ea
    style S3 fill:#dcfce7,stroke:#22c55e
    style DNS fill:#fef9c3,stroke:#eab308
    style HP fill:#f3e8ff,stroke:#9333ea
    style LE fill:#f3e8ff,stroke:#9333ea
    style CE fill:#f3e8ff,stroke:#9333ea
    style IDX fill:#dcfce7,stroke:#22c55e
    style UN fill:#fef9c3,stroke:#eab308
```

**Data flows:**
- Fetchers are stateless; they pull URLs from the Frontier, fetch, store to S3, ACK
- Parsers are async; triggered by S3 events; extract links + content
- URL Frontier is the system's brain: schedules which URL to crawl next and when

---

## Deep Dives

### 1. URL Frontier — The Scheduler

The URL Frontier has two jobs:
1. **Priority:** crawl high-value URLs first (PageRank, freshness signal)
2. **Politeness:** don't send more than 1 req/sec to any domain

```
Two-queue architecture:

Front queues (by priority):
  High-priority queue: news sites, .gov, high-PageRank domains
  Normal queue: everything else
  Low-priority queue: rarely updated, low-authority sites

Back queues (per domain, with cooldown):
  back_queue[nytimes.com] → [url1, url2, url3]  (delay: 1 sec between fetches)
  back_queue[example.com] → [url4, url5]         (delay: 5 sec)
  back_queue[lowvalue.com] → [url6]               (delay: 60 sec)

Scheduler: 
  Every tick, pick the back queue whose next_fetch_time <= now
  Route its URL to a fetcher worker
  Update next_fetch_time[domain] = now + crawl_delay
```

**Crawl delay per domain:**
- Read `Crawl-delay` from robots.txt (if specified)
- Default: 1 request per second per domain
- Respect `Allow`/`Disallow` rules per URL path

**Storage of frontier:** Redis sorted sets (score = next_fetch_time). `ZRANGEBYSCORE frontier 0 {now_ms}` returns URLs ready to fetch.

---

### 2. Deduplication — Bloom Filter

Tracking 50 billion URLs: naive approach = 50B × 20 bytes/URL = 1 TB of memory. Not viable.

**Bloom filter:**
- Probabilistic data structure: `add(url)` and `might_contain(url)`
- False positive rate: ~1% at 10 bits/element
- 50B URLs × 10 bits = 500 Gb → ~60 GB of RAM
- Distributed across 60 machines with 1 GB each, or use Redis Bloom module

```java
class BloomFilter {
    private final BitSet bits;
    private final int numHashFunctions;
    private final int numBits;

    BloomFilter(int capacity, double fpRate) {
        this.numBits = (int) (-capacity * Math.log(fpRate) / (Math.log(2) * Math.log(2)));
        this.numHashFunctions = (int) ((double) numBits / capacity * Math.log(2));
        this.bits = new BitSet(numBits);
    }

    void add(String url) {
        for (int seed = 0; seed < numHashFunctions; seed++) {
            int pos = Math.abs(MurmurHash3.hash32(url, seed)) % numBits;
            bits.set(pos);
        }
    }

    boolean mightContain(String url) {
        for (int seed = 0; seed < numHashFunctions; seed++) {
            int pos = Math.abs(MurmurHash3.hash32(url, seed)) % numBits;
            if (!bits.get(pos)) return false;
        }
        return true;
    }
}
```

**False positive consequence:** occasionally re-crawl a page we've seen. Acceptable — 1% of 1B pages = 10M wasted fetches/day. Much better than the alternative (tracking all URLs in memory).

**URL normalization before Bloom filter:**
```java
String normalizeUrl(String rawUrl) throws URISyntaxException {
    URI uri = new URI(rawUrl.toLowerCase());
    // Sort query parameters
    String sortedQuery = uri.getQuery() == null ? null :
        Arrays.stream(uri.getQuery().split("&"))
              .sorted()
              .collect(Collectors.joining("&"));
    // Remove trailing slash from path
    String path = uri.getPath().replaceAll("/+$", "");
    return new URI(uri.getScheme(), uri.getAuthority(), path, sortedQuery, null).toString();
}
```

Without normalization, `example.com/page`, `example.com/page/`, `Example.com/page`, and `example.com/page#section` all look like different URLs.

---

### 3. HTML Parsing and Link Extraction

```java
void parsePage(String s3Key, String sourceUrl) {
    String html = s3.get(s3Key);
    Document doc = Jsoup.parse(html, sourceUrl);

    List<String> newLinks = new ArrayList<>();
    for (Element tag : doc.select("a[href]")) {
        String absolute = tag.absUrl("href");  // resolves relative URLs using baseUrl
        String normalized = normalizeUrl(absolute);
        if (!bloomFilter.mightContain(normalized)) {
            newLinks.add(normalized);
        }
    }

    // Send text content to indexing pipeline
    String textContent = doc.body().text();
    indexingQueue.publish(Map.of("url", sourceUrl, "content", textContent));

    // Add new URLs to frontier
    for (String url : newLinks) {
        bloomFilter.add(url);
        int priority = computePriority(url);
        frontier.add(url, priority);
    }
}
```

**Content types:**
- HTML → parse normally
- PDF → extract text with pdfplumber
- Images → skip (or store URL for image indexing)
- JavaScript-heavy SPA → headless browser (expensive; only for top-N domains)

---

### 4. Robots.txt Compliance

```java
// Using crawlercommons library
Map<String, SimpleRobotRules> robotsCache = new HashMap<>();
Map<String, Long> robotsCachedAt = new HashMap<>();
static final long TTL_MS = 86_400_000L;  // 24h

boolean canFetch(String url) throws Exception {
    String domain = new URI(url).getHost();
    long now = System.currentTimeMillis();
    if (!robotsCache.containsKey(domain) || now - robotsCachedAt.get(domain) > TTL_MS) {
        byte[] robotsTxt = httpClient.get("https://" + domain + "/robots.txt");
        SimpleRobotRulesParser parser = new SimpleRobotRulesParser();
        robotsCache.put(domain, parser.parseContent(url, robotsTxt, "text/plain", List.of("MyBot")));
        robotsCachedAt.put(domain, now);
    }
    return robotsCache.get(domain).isAllowed(url);
}
```

**Key directives:**
- `Disallow: /private/` → skip all URLs under /private/
- `Crawl-delay: 10` → wait 10 seconds between requests
- `Sitemap: https://example.com/sitemap.xml` → crawl sitemap for structured URL discovery

---

### 5. Fault Tolerance

**Worker crash:** URL goes back to frontier after fetch_timeout (30s). Redis Sorted Set: score = deadline. Worker ACKs when done; no ACK → score expires → another worker picks it up.

**DNS failures:** Maintain local DNS cache (TTL 5 min) on each fetcher. Avoids ~11,500 DNS lookups/sec hitting public resolvers. Use multiple DNS resolvers for redundancy.

**Storage failures:** S3 is durable; use multipart upload for large pages. HTML stored with key = `{crawl_cycle}/{url_hash}.html`.

**Re-crawl policy:**
- News sites: re-crawl every 1 hour (content changes frequently)
- Static pages: re-crawl every 30 days
- Signal: `Last-Modified` header + ETag — if ETag unchanged, skip re-index

---

## Data Model

```
Redis:
  frontier:{domain}  → Sorted Set (url → next_fetch_time)  [per-domain back queue]
  crawled_domains    → Hash (domain → {crawl_delay, last_crawled_at, robots_hash})
  
S3:
  s3://crawler-bucket/{cycle}/{date}/{url_hash}/
    raw.html
    metadata.json  → {url, fetched_at, status_code, content_type, content_length}

PostgreSQL (URL index — alternative to Bloom filter for exact dedup):
  crawled_urls:
    url_hash  BIGINT PRIMARY KEY  -- sha256 of normalized URL, truncated to 64 bits
    url       TEXT
    last_crawled_at TIMESTAMPTZ
    page_rank FLOAT
    
  Bloom filter preferred at petabyte scale; PostgreSQL for smaller crawls needing exact dedup
```

---

## Tradeoffs & Alternatives

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| URL dedup | Bloom filter | DB set | Bloom: 60 GB for 50B URLs; DB: 1 TB+ and slower |
| Frontier | Redis sorted sets | In-memory priority queue | Redis: distributed; survives worker crashes; in-memory: not durable |
| HTML storage | S3 | Local disk | S3: durable, cheap, decouples fetch from parse |
| Parsing | Async (S3-triggered) | Inline after fetch | Async: parsing doesn't block fetcher throughput |
| robots.txt | Per-domain cache TTL 24h | Fetch on every request | Cache: avoids 11,500 robots.txt fetches/sec |

---

## Interview Questions

### Ask the interviewer (clarify before designing)

1. What's the target scale — single site (Googlebot-scale) or focused domain?
2. Do we need to re-crawl, or is this a one-time snapshot?
3. What level of politeness is required — are we crawling public or partner sites?
4. Do we need to handle JavaScript-heavy SPAs?
5. What do we do with the crawled content — just store, or immediately index?
6. How do we handle login-protected pages?

### Expect from the interviewer (they will probe these)

1. **"How do you avoid crawling the same URL twice?"** → Bloom filter: 50B URLs × 10 bits = 60 GB; 1% false positive rate is acceptable
2. **"What is the URL Frontier?"** → Priority queue + politeness scheduler; front queues for priority, back queues per domain with cooldown; Redis sorted sets
3. **"How do you respect robots.txt?"** → Fetch and cache per domain with 24h TTL; check can_fetch() before every crawl; respect Crawl-delay directive
4. **"What if a fetcher crashes?"** → URL not ACK'd; frontier's sorted set detects timeout (deadline passed); URL requeued automatically
5. **"How do you normalize URLs?"** → Lowercase, remove fragment, sort query params, remove trailing slash; prevents Bloom filter treating same page as multiple URLs
6. **"How do you prioritize which pages to crawl first?"** → PageRank score, domain authority, freshness signal (Content-Last-Modified); news sites crawled hourly, static pages monthly
7. **"How do you detect duplicate content (not URLs)?"** → SimHash of page text: 64-bit fingerprint; similar pages have small Hamming distance; near-duplicate detection without full content comparison
8. **"What about JavaScript-rendered pages (SPAs)?"** → Expensive: headless Chrome/Puppeteer; only feasible for top-N high-value domains; most of the web is still server-rendered HTML
9. **"How do you scale the fetcher fleet?"** → Stateless workers pull from frontier queue; auto-scale on queue depth; each worker handles ~100 pages/sec; 115 workers for 11,500/sec target
10. **"How do you handle cyclic links?"** → Bloom filter prevents re-visiting already-seen URLs in the same cycle; cycle detection via crawl_epoch: only add URLs with new crawl_epoch

### Design variants

- **"Make it focused (crawl only finance news)"** → Content classifier on fetched pages; only enqueue links from pages that pass the filter; seed from curated financial domains
- **"Add incremental re-crawling"** → Track ETag and Last-Modified per URL; on re-crawl, send conditional GET `If-None-Match: {etag}`; if 304 Not Modified, skip re-index
- **"Scale to real-time (crawl trending URLs immediately)"** → Priority frontier: high-priority queue gets immediately available workers; trending URLs published via Kafka get injected into high-priority queue

