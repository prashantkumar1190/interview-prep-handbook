---
id: multiply-strings
title: Multiply Strings
slug: /dsa/problems/multiply-strings
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - math-geometry
---

# Multiply Strings

## Problem

Given two non-negative integers num1 and num2 represented as strings, return the product of num1 and num2 as a string. You cannot convert the input directly to an integer.

## Approach

> **U:** Two non-negative integers as strings (no leading zeros except "0"); return product as string; cannot convert to int/long (may overflow).
> **M:** "Grade-school multiplication" → Each digit pair num1[i]*num2[j] contributes to pos[i+j] and pos[i+j+1] in a result array
> **R:** `"23"×"6"`: 3*6=18→pos[2]+=8,pos[1]+=1; 2*6=12→pos[1]+=2,pos[0]+=1; propagate: pos=[1,3,8] → `"138"` ✓ · Edge: `"0"×anything`→"0" ✓

**Simulate grade-school multiplication.** `nums1[i] * nums2[j]` contributes to position `i + j` and `i + j + 1`.

## Solution

```java
public String multiply(String num1, String num2) {
    int m = num1.length(), n = num2.length();
    int[] pos = new int[m + n];
    for (int i = m - 1; i >= 0; i--)
        for (int j = n - 1; j >= 0; j--) {
            int mul = (num1.charAt(i) - '0') * (num2.charAt(j) - '0');
            int p1 = i + j, p2 = i + j + 1;
            int sum = mul + pos[p2];
            pos[p2] = sum % 10;
            pos[p1] += sum / 10;
        }
    StringBuilder sb = new StringBuilder();
    for (int d : pos) if (!(sb.length() == 0 && d == 0)) sb.append(d);
    return sb.length() == 0 ? "0" : sb.toString();
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Add Strings | Easy | Simpler version — add two string numbers with carry |
| Plus One | Easy | Add one to array-form integer — carry propagation |
| String to Integer (atoi) | Medium | Parse integer from string with sign and overflow check |
| Pow(x, n) | Medium | Fast exponentiation — same domain of large-number math |
