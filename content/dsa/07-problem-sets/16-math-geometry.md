---
id: dsa-problem-sets-math-geometry
title: Math & Geometry
slug: /dsa/problem-sets/math-geometry
track: dsa
prerequisites: []
minutes: 14
tags: []
---

# Math & Geometry

## Core Concepts

**Common patterns:**
- Matrix in-place manipulation: rotate, spiral, zero-out
- Fast exponentiation: O(log n) instead of O(n)
- Detecting cycles: Floyd's or set membership
- Large number arithmetic without overflow tricks

---

## Rotate Image

> **U:** n×n matrix; rotate 90° clockwise in-place; n ≥ 1; confirm clockwise (not counterclockwise).
> **M:** "In-place matrix transform" → Transpose (swap matrix[i][j] with matrix[j][i]) then reverse each row
> **R:** `[[1,2,3],[4,5,6],[7,8,9]]`: transpose→`[[1,4,7],[2,5,8],[3,6,9]]`; reverse rows→`[[7,4,1],[8,5,2],[9,6,3]]` ✓ · Edge: n=1→unchanged ✓

**Problem:** You are given an n×n 2D matrix representing an image. Rotate the image 90° clockwise in-place (do not allocate another 2D matrix).

**Rotate 90° clockwise = transpose + reverse each row.**

```java
public void rotate(int[][] matrix) {
    int n = matrix.length;
    // Step 1: Transpose (swap across main diagonal)
    for (int i = 0; i < n; i++)
        for (int j = i + 1; j < n; j++) {
            int tmp = matrix[i][j]; matrix[i][j] = matrix[j][i]; matrix[j][i] = tmp;
        }
    // Step 2: Reverse each row
    for (int[] row : matrix) {
        int l = 0, r = row.length - 1;
        while (l < r) { int tmp = row[l]; row[l++] = row[r]; row[r--] = tmp; }
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Transpose Matrix | Easy | Only step 1 of rotate — swap across diagonal |
| Spiral Matrix | Medium | Traverse in spiral order using shrinking boundaries |
| Flip Image | Easy | Reverse each row then complement each bit |
| Rotate Array | Medium | Rotate 1D array by k positions — reverse three times |

---

## Spiral Matrix

> **U:** m×n matrix (can be non-square); return all elements in spiral clockwise order starting top-left; at least one element.
> **M:** "Matrix traversal with shrinking boundaries" → Track top/bottom/left/right; peel one full ring per while-loop iteration
> **R:** `[[1,2,3],[4,5,6],[7,8,9]]`: top row [1,2,3]; right col [6,9]; bottom row rev [8,7]; left col rev [4]; center [5] → `[1,2,3,6,9,8,7,4,5]` ✓ · Edge: single row→return in order ✓

**Problem:** Given an m×n matrix, return all elements in spiral order (clockwise, starting from top-left corner).

**Simulate:** peel layers by tracking boundaries top/bottom/left/right.

```java
public List<Integer> spiralOrder(int[][] matrix) {
    List<Integer> result = new ArrayList<>();
    int top = 0, bottom = matrix.length - 1, left = 0, right = matrix[0].length - 1;
    while (top <= bottom && left <= right) {
        for (int c = left; c <= right; c++) result.add(matrix[top][c]);
        top++;
        for (int r = top; r <= bottom; r++) result.add(matrix[r][right]);
        right--;
        if (top <= bottom) { for (int c = right; c >= left; c--) result.add(matrix[bottom][c]); bottom--; }
        if (left <= right) { for (int r = bottom; r >= top; r--) result.add(matrix[r][left]); left++; }
    }
    return result;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Spiral Matrix II | Medium | Generate n×n matrix filled in spiral order — same boundary logic |
| Rotate Image | Medium | In-place 90° rotation — transpose + reverse rows |
| Set Matrix Zeroes | Medium | Mark rows/cols to zero — use first row/col as flags |
| Diagonal Traverse | Medium | Zigzag traversal of matrix diagonals |

---

## Set Matrix Zeroes

> **U:** m×n matrix; if any cell is 0, zero out its entire row and column in-place; O(1) extra space required.
> **M:** "In-place matrix modification with markers" → Use first row/col as flags; separately track if first row/col themselves need zeroing
> **R:** `[[1,1,1],[1,0,1],[1,1,1]]`: mark row 1 and col 1 in first row/col; zero out interior → `[[1,0,1],[0,0,0],[1,0,1]]` ✓ · Edge: all zeros→unchanged ✓

**Problem:** Given an m×n integer matrix, if any element is 0, set its entire row and column to 0. Do this in-place using O(1) extra space.

**Without O(mn) extra space:** Use first row and first column as markers. Handle the first row/column separately.

```java
public void setZeroes(int[][] matrix) {
    int m = matrix.length, n = matrix[0].length;
    boolean firstRowZero = false, firstColZero = false;
    for (int j = 0; j < n; j++) if (matrix[0][j] == 0) firstRowZero = true;
    for (int i = 0; i < m; i++) if (matrix[i][0] == 0) firstColZero = true;
    // Use first row/col as markers
    for (int i = 1; i < m; i++) for (int j = 1; j < n; j++)
        if (matrix[i][j] == 0) { matrix[i][0] = 0; matrix[0][j] = 0; }
    // Zero out cells based on markers
    for (int i = 1; i < m; i++) for (int j = 1; j < n; j++)
        if (matrix[i][0] == 0 || matrix[0][j] == 0) matrix[i][j] = 0;
    if (firstRowZero) for (int j = 0; j < n; j++) matrix[0][j] = 0;
    if (firstColZero) for (int i = 0; i < m; i++) matrix[i][0] = 0;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Spiral Matrix | Medium | Traverse, not modify — same m×n matrix mechanics |
| Game of Life | Medium | In-place state transitions — encode two states in one cell |
| Number of Islands | Medium | DFS/BFS flood fill on a matrix |
| Find Valid Matrix Given Row and Column Sums | Medium | Construct a matrix satisfying constraints |

---

## Happy Number

> **U:** Positive integer; repeatedly replace with sum of squares of digits; return true if reaches 1; non-happy numbers cycle forever.
> **M:** "Cycle detection in a sequence" → HashSet to detect revisit; or Floyd's fast/slow pointer on the digit-square sequence
> **R:** n=19: 1²+9²=82→8²+2²=68→6²+8²=100→1²+0²+0²=1 → `true` ✓ · Edge: n=1→true immediately ✓

**Problem:** Starting with any positive integer n, replace it with the sum of the squares of its digits and repeat. Numbers for which this process eventually reaches 1 are happy numbers. Return true if n is a happy number.

**Detect cycle with Floyd's or a HashSet.** A happy number eventually reaches 1; others cycle.

```java
public boolean isHappy(int n) {
    Set<Integer> seen = new HashSet<>();
    while (n != 1) {
        if (!seen.add(n)) return false;
        int next = 0;
        while (n > 0) { int d = n % 10; next += d * d; n /= 10; }
        n = next;
    }
    return true;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Linked List Cycle | Easy | Same cycle detection — Floyd's slow/fast is cleaner |
| Perfect Squares | Medium | Min squares summing to n — DP or BFS |
| Add Digits | Easy | Digit sum to single digit — digital root formula |
| Ugly Number | Easy | Check if number factors only into 2, 3, 5 |

---

## Plus One

> **U:** Non-empty array of digits representing a non-negative integer (no leading zeros except [0]); add one; digits are 0–9.
> **M:** "Carry propagation" → Traverse right-to-left; increment if digit < 9 and return; set to 0 and continue if digit == 9
> **R:** `[1,2,9]`: 9→0 carry; 2→3 no carry → `[1,3,0]` ✓ · Edge: `[9,9,9]`→`[1,0,0,0]` (new leading 1) ✓

**Problem:** You are given a large integer represented as an integer array of digits. The digits are stored most-significant-digit first with no leading zeros. Increment the integer by one and return the resulting array of digits.

```java
public int[] plusOne(int[] digits) {
    for (int i = digits.length - 1; i >= 0; i--) {
        if (digits[i] < 9) { digits[i]++; return digits; }
        digits[i] = 0;
    }
    int[] result = new int[digits.length + 1];
    result[0] = 1;
    return result;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Add to Array-Form of Integer | Easy | Add an integer to array-represented number — carry left |
| Plus One Linked List | Medium | Same carry propagation on a linked list |
| Multiply Strings | Medium | Grade-school multiplication without converting to int |
| Add Binary | Easy | Same carry logic in base 2 |

---

## Pow(x, n) — Fast Exponentiation

> **U:** x is a double; n is a 32-bit integer (can be negative or zero); return x^n; must handle n=Integer.MIN_VALUE (overflow trap — convert to long immediately).
> **M:** "Fast power / large exponent" → Repeated squaring: if n is odd multiply result by x, always square x and halve n (O(log n))
> **R:** x=2.0, n=10: n even: x=4,n=5(odd)→res*=4; x=16,n=2→x=256,n=1(odd)→res*=256; res=4*256=1024=2^10 ✓ · Edge: n=0→1.0; n<0→invert x ✓

**Problem:** Implement pow(x, n), which calculates x raised to the power n (i.e., x^n). Handle both positive and negative exponents.

**Halve the exponent each step.** O(log n).

```java
public double myPow(double x, int n) {
    long N = n;  // use long to handle Integer.MIN_VALUE
    if (N < 0) { x = 1 / x; N = -N; }
    double result = 1;
    while (N > 0) {
        if ((N & 1) == 1) result *= x;
        x *= x;
        N >>= 1;
    }
    return result;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Sqrt(x) | Easy | Integer square root — binary search or Newton's method |
| Super Pow | Medium | x^n mod 1337 for very large n given as array |
| Count Primes | Medium | Sieve of Eratosthenes — log-scale prime elimination |
| Fast Matrix Exponentiation | Medium | Raise a matrix to power n — same repeated-squaring |

---

## Multiply Strings

> **U:** Two non-negative integers as strings (no leading zeros except "0"); return product as string; cannot convert to int/long (may overflow).
> **M:** "Grade-school multiplication" → Each digit pair num1[i]*num2[j] contributes to pos[i+j] and pos[i+j+1] in a result array
> **R:** `"23"×"6"`: 3*6=18→pos[2]+=8,pos[1]+=1; 2*6=12→pos[1]+=2,pos[0]+=1; propagate: pos=[1,3,8] → `"138"` ✓ · Edge: `"0"×anything`→"0" ✓

**Problem:** Given two non-negative integers num1 and num2 represented as strings, return the product of num1 and num2 as a string. You cannot convert the input directly to an integer.

**Simulate grade-school multiplication.** `nums1[i] * nums2[j]` contributes to position `i + j` and `i + j + 1`.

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

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Add Strings | Easy | Simpler version — add two string numbers with carry |
| Plus One | Easy | Add one to array-form integer — carry propagation |
| String to Integer (atoi) | Medium | Parse integer from string with sign and overflow check |
| Pow(x, n) | Medium | Fast exponentiation — same domain of large-number math |

---

## Detect Squares

> **U:** Stream of add/count operations; count axis-aligned squares where all 4 corners exist; points can be added multiple times (counts matter); queries may hit a point with no valid squares.
> **M:** "Geometric property with HashMap-based coordinate lookup" → For each diagonal point, check if other two corners exist using frequency maps; multiply counts
> **R:** add(3,10), add(11,2), add(3,2); count(11,10): diagonal=(3,2), need (11,2)✓ and (3,10)✓ → count=`1` ✓ · Edge: collinear points (same x or y) → skip (not a valid square diagonal) ✓

**Problem:** You have a data structure that supports adding points and counting axis-aligned squares. For a count(point) query, return the number of ways to choose three other points from the added points such that all four points form an axis-aligned square. Points with the same coordinates may be added multiple times.

**Count points.** For each query point P, iterate over all points with same x to find diagonally opposite corners.

```java
class DetectSquares {
    private Map<Integer, Map<Integer, Integer>> xMap = new HashMap<>();  // x → {y → count}
    private List<int[]> points = new ArrayList<>();

    public void add(int[] point) {
        int x = point[0], y = point[1];
        xMap.computeIfAbsent(x, k -> new HashMap<>()).merge(y, 1, Integer::sum);
        points.add(point);
    }

    public int count(int[] point) {
        int px = point[0], py = point[1], total = 0;
        Map<Integer, Integer> col = xMap.getOrDefault(px, new HashMap<>());
        for (int[] p : points) {
            int x = p[0], y = p[1];
            if (Math.abs(py - y) != Math.abs(px - x) || x == px || y == py) continue;
            total += col.getOrDefault(y, 0)
                   * xMap.getOrDefault(x, new HashMap<>()).getOrDefault(py, 0);
        }
        return total;
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Square | Medium | Check if 4 points form a square — distances + diagonal |
| Max Points on a Line | Hard | GCD-normalized slope as HashMap key |
| Line Reflection | Medium | Check if points are symmetric about a vertical line |
| Count Lattice Points Inside a Circle | Medium | Enumerate integer points within circle radius |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Rotate Image — can you do it without the two-step (transpose + reverse)?"*
   → Four-way swap in a single pass: rotate each element and its three 90°-rotation partners simultaneously. `(r, c) → (c, n-1-r) → (n-1-r, n-1-c) → (n-1-c, r)`. Still O(n²) time, O(1) space — just one pass vs two.

2. *"Spiral Matrix — how would you handle sparse entries or non-square matrices?"*
   → The shrinking-boundary approach handles non-square naturally. After visiting each edge, check `top <= bottom` and `left <= right` before the next direction to handle odd-shaped boundaries.

3. *"Pow(x, n) — what's the edge case with n = Integer.MIN_VALUE?"*
   → `-Integer.MIN_VALUE` overflows `int` range. Convert to `long N = n` immediately. Then `Math.abs(N)` is safe. Always mention this.

4. *"Set Matrix Zeroes — what if you can only use O(1) extra space?"*
   → Use the first row and first column of the matrix itself as the marker arrays. Track separately whether the first row/column themselves need zeroing (requires two boolean variables).

5. *"Happy Number — how do you know it won't loop infinitely?"*
   → For any number, repeated digit-squaring eventually enters a cycle. Use Floyd's cycle detection (slow/fast pointers on the sequence of values) OR a HashSet to detect revisiting.

**Problem space complexity:**

| Problem | Brute Force Space | Optimized Space |
|---|---|---|
| Rotate Image | O(n²) copy | O(1) in-place transpose+reverse |
| Set Matrix Zeroes | O(m+n) marker arrays | O(1) using row/col as markers |
| Spiral Matrix | O(m×n) result | O(1) extra (result array doesn't count) |
| Happy Number | O(1) if cycle known | O(1) Floyd's cycle vs O(n) HashSet |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Transpose Matrix | Easy | Swap across diagonal (simpler than rotate) |
| Count Primes | Medium | Sieve of Eratosthenes O(n log log n) |
| Excel Sheet Column Number | Easy | Base-26 to decimal conversion |
| Rectangle Area | Medium | Inclusion-exclusion for overlapping rectangles |
| Max Points on a Line | Hard | GCD-normalized slope as HashMap key |

---

## Pattern Recognition

```
"Rotate 2D array in-place"              → Transpose (swap across diagonal) + reverse rows
"Traverse matrix in spiral"             → Shrinking-boundary (top/bottom/left/right)
"Fast power / large exponent"           → Repeated squaring, convert n to long
"Integer overflow in multiply"          → Use long; check sign/value carefully
"Cycle detection in a sequence"         → Floyd's slow/fast pointers
"Geometric property (points, squares)"  → HashMap-based O(1) lookup by coordinate
```
