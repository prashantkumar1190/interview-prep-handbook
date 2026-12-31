---
id: encode-and-decode-strings
title: Encode and Decode Strings
slug: /dsa/problems/encode-and-decode-strings
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - arrays-hashing
---

# Encode and Decode Strings

## Problem

Design an algorithm to encode a list of strings to a single string, and decode that string back to the original list. The encoded string must be transmittable over a network.

## Approach

> **U:** List of strings (can contain any character including `#` and spaces); must encode to a single string and decode back exactly; design the protocol yourself.
> **M:** "Length-prefix encoding" → `len#str` per element; decoder reads length, skips `#`, extracts exactly that many chars (O(n) each)
> **R:** Trace `["hello","#world"]`: encode → `"5#hello6##world"`; decode: i=0 → j=1, len=5, extract "hello"; i=7 → j=8, len=6, extract "#world" ✓ · Edge: `[""]` → encodes as "0#", decodes back to `[""]` ✓

Length-prefix encoding. `4#word` means "next 4 chars are a word".

## Complexity

O(n) encode and decode, where n = total chars across all strings.

## Solution

```java
public String encode(List<String> strs) {
    StringBuilder sb = new StringBuilder();
    for (String s : strs) {
        sb.append(s.length()).append('#').append(s);
    }
    return sb.toString();
}

public List<String> decode(String s) {
    List<String> result = new ArrayList<>();
    int i = 0;
    while (i < s.length()) {
        int j = s.indexOf('#', i);
        int len = Integer.parseInt(s.substring(i, j));
        result.add(s.substring(j + 1, j + 1 + len));
        i = j + 1 + len;
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Serialize and Deserialize Binary Tree | Hard | Same encoding challenge but for tree structure with null markers |
| Serialize and Deserialize BST | Medium | Compact encoding exploiting BST properties (no nulls needed) |
| Design a File System | Medium | Similar protocol design — paths as keys, values as integers |
| String Compression | Easy | Run-length encoding; consecutive repeated chars → count + char |
| Implement strStr() | Easy | String scanning foundation used in length-prefix decoding |
