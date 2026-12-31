---
id: design-twitter
title: Design Twitter
slug: /dsa/problems/design-twitter
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - heap
---

# Design Twitter

## Problem

Design a simplified Twitter where users can post tweets, follow/unfollow other users, and retrieve the 10 most recent tweets in their news feed (from themselves and those they follow), ordered from most to least recent.

## Approach

> **U:** Users post tweets (global timestamp order); follow/unfollow any user; getNewsFeed returns 10 most recent tweets from self + followees; a user always sees their own tweets; timestamps are unique.
> **M:** "Merge k sorted sequences by recency" → Max-heap over most recent tweet per user, iteratively pull next (O(follows · log(follows)) per getNewsFeed)
> **R:** user1 posts tweet 5, user2 posts tweet 10; user1 follows user2; getNewsFeed(1): push last tweet of each: (t=10,user2),(t=5,user1) into max-heap; pop (10,user2)→add, push user2's prev if any; pop (5,user1)→add; return [10,5,...] ✓ · Edge: user has no tweets and no followees → return [] ✓; unfollow removes from feed ✓

**Combine hash map + min-heap.** For each user, store their tweets. For the feed, merge-sort the top 10 across followed users.

## Solution

```java
class Twitter {
    private Map<Integer, List<int[]>> tweets = new HashMap<>();  // userId → [timestamp, tweetId]
    private Map<Integer, Set<Integer>> following = new HashMap<>();
    private int time = 0;

    public void postTweet(int userId, int tweetId) {
        tweets.computeIfAbsent(userId, k -> new ArrayList<>()).add(new int[]{time++, tweetId});
    }

    public List<Integer> getNewsFeed(int userId) {
        PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> b[0] - a[0]);
        Set<Integer> users = new HashSet<>(following.getOrDefault(userId, new HashSet<>()));
        users.add(userId);
        for (int uid : users) {
            List<int[]> ts = tweets.getOrDefault(uid, Collections.emptyList());
            if (!ts.isEmpty()) {
                int idx = ts.size() - 1;
                heap.offer(new int[]{ts.get(idx)[0], ts.get(idx)[1], uid, idx});
            }
        }
        List<Integer> result = new ArrayList<>();
        while (!heap.isEmpty() && result.size() < 10) {
            int[] top = heap.poll();
            result.add(top[1]);
            if (top[3] > 0) {
                List<int[]> ts = tweets.get(top[2]);
                int prevIdx = top[3] - 1;
                heap.offer(new int[]{ts.get(prevIdx)[0], ts.get(prevIdx)[1], top[2], prevIdx});
            }
        }
        return result;
    }

    public void follow(int followerId, int followeeId) {
        following.computeIfAbsent(followerId, k -> new HashSet<>()).add(followeeId);
    }

    public void unfollow(int followerId, int followeeId) {
        following.getOrDefault(followerId, new HashSet<>()).remove(followeeId);
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge K Sorted Lists | Hard | Core sub-problem: merge k users' tweet timelines by recency |
| LRU Cache | Medium | Design: HashMap + doubly linked list for O(1) ops |
| Find Median from Data Stream | Hard | Real-time ordered data structure — different invariant |
| Snapshot Array | Medium | Versioned data per key, similar to per-user tweet history |
| Design a Search Autocomplete System | Hard | Real-time feed filtering + ranking by frequency |
