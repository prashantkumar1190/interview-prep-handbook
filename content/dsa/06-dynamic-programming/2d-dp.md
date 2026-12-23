---
id: dsa-dynamic-programming-2d-dp
title: 2D Dynamic Programming
slug: /dsa/dynamic-programming/2d-dp
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# 2D Dynamic Programming

## What It Is

2D DP uses a table where `dp[i][j]` represents the answer for subproblems involving two dimensions — typically two strings, or a grid.

---

## Longest Common Subsequence (LCS)

**State:** `dp[i][j]` = LCS length of `s1[0:i]` and `s2[0:j]`

```java
int longestCommonSubsequence(String text1, String text2) {
    int m = text1.length(), n = text2.length();
    int[][] dp = new int[m + 1][n + 1];

    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (text1.charAt(i - 1) == text2.charAt(j - 1)) {
                dp[i][j] = 1 + dp[i - 1][j - 1];
            } else {
                dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
            }
        }
    }

    return dp[m][n];
}
```

**Transition:**
- Characters match: extend the previous LCS by 1
- No match: take the best of "skip from s1" or "skip from s2"

---

## Edit Distance

**State:** `dp[i][j]` = min operations to convert `word1[0:i]` to `word2[0:j]`

```java
int minDistance(String word1, String word2) {
    int m = word1.length(), n = word2.length();
    int[][] dp = new int[m + 1][n + 1];

    // Base cases: convert to/from empty string
    for (int i = 0; i <= m; i++) dp[i][0] = i;
    for (int j = 0; j <= n; j++) dp[0][j] = j;

    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (word1.charAt(i - 1) == word2.charAt(j - 1)) {
                dp[i][j] = dp[i - 1][j - 1];   // no operation needed
            } else {
                dp[i][j] = 1 + Math.min(dp[i - 1][j - 1],      // replace
                               Math.min(dp[i - 1][j],            // delete from word1
                                        dp[i][j - 1]));           // insert into word1
            }
        }
    }

    return dp[m][n];
}
```

---

## Distinct Subsequences

```java
int numDistinct(String s, String t) {
    int m = s.length(), n = t.length();
    int[][] dp = new int[m + 1][n + 1];

    for (int i = 0; i <= m; i++) dp[i][0] = 1;  // empty t = 1 way (delete all)

    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            dp[i][j] = dp[i - 1][j];   // don't use s[i-1]
            if (s.charAt(i - 1) == t.charAt(j - 1)) {
                dp[i][j] += dp[i - 1][j - 1];  // use s[i-1] to match t[j-1]
            }
        }
    }

    return dp[m][n];
}
```

---

## Interleaving String

```java
boolean isInterleave(String s1, String s2, String s3) {
    int m = s1.length(), n = s2.length();
    if (m + n != s3.length()) return false;

    boolean[][] dp = new boolean[m + 1][n + 1];
    dp[0][0] = true;

    for (int i = 1; i <= m; i++) dp[i][0] = dp[i - 1][0] && s1.charAt(i - 1) == s3.charAt(i - 1);
    for (int j = 1; j <= n; j++) dp[0][j] = dp[0][j - 1] && s2.charAt(j - 1) == s3.charAt(j - 1);

    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            dp[i][j] = (dp[i - 1][j] && s1.charAt(i - 1) == s3.charAt(i + j - 1)) ||
                       (dp[i][j - 1] && s2.charAt(j - 1) == s3.charAt(i + j - 1));
        }
    }

    return dp[m][n];
}
```

---

## Maximal Square

Grid problem — find largest square of 1s:

```java
int maximalSquare(char[][] matrix) {
    int rows = matrix.length, cols = matrix[0].length;
    int[][] dp = new int[rows][cols];
    int maxSide = 0;

    for (int r = 0; r < rows; r++) {
        for (int c = 0; c < cols; c++) {
            if (matrix[r][c] == '1') {
                if (r == 0 || c == 0) {
                    dp[r][c] = 1;
                } else {
                    dp[r][c] = 1 + Math.min(dp[r - 1][c], Math.min(dp[r][c - 1], dp[r - 1][c - 1]));
                }
                maxSide = Math.max(maxSide, dp[r][c]);
            }
        }
    }

    return maxSide * maxSide;
}
// dp[r][c] = side length of largest square with bottom-right corner at (r,c)
```

---

## 2D DP Tips

**Building the table:**
1. Rows = first string/sequence (length m)
2. Columns = second string/sequence (length n)
3. Add a row/column of 0s (or base values) at index 0 for empty-string cases
4. Fill row by row, left to right

**Visualizing the transitions:**
```
LCS example for "abc" and "ac":
     ""  a  c
""  [ 0, 0, 0 ]
a   [ 0, 1, 1 ]
b   [ 0, 1, 1 ]
c   [ 0, 1, 2 ]
```

**Space optimization:** many 2D DPs only need the previous row:
```java
int lcsSpaceOptimized(String text1, String text2) {
    int n = text2.length();
    int[] prev = new int[n + 1];

    for (char c : text1.toCharArray()) {
        int[] curr = new int[n + 1];
        for (int j = 1; j <= n; j++) {
            if (c == text2.charAt(j - 1)) {
                curr[j] = 1 + prev[j - 1];
            } else {
                curr[j] = Math.max(prev[j], curr[j - 1]);
            }
        }
        prev = curr;
    }

    return prev[n];
}
```

---

## Practice Problems

| Problem | State | Complexity |
|---------|-------|------------|
| Longest Common Subsequence | dp[i][j] = LCS of s1[:i], s2[:j] | O(m·n) |
| Edit Distance | dp[i][j] = min ops w1[:i]→w2[:j] | O(m·n) |
| Distinct Subsequences | dp[i][j] = ways s[:i] contains t[:j] | O(m·n) |
| Interleaving String | dp[i][j] = can interleave | O(m·n) |
| Maximal Square | dp[r][c] = square side at (r,c) | O(m·n) |
| Longest Common Substring | dp[i][j] = LCS ending here | O(m·n) |
