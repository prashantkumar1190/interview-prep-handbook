---
id: dsa-problem-sets-bit-manipulation
title: Bit Manipulation
slug: /dsa/problem-sets/bit-manipulation
track: dsa
prerequisites: []
minutes: 12
tags: []
---

# Bit Manipulation

## Core Concepts

**Key operations:**
| Operation | Java | Use Case |
|---|---|---|
| AND | `a & b` | Mask off bits, check if bit set |
| OR | `a \| b` | Set bits |
| XOR | `a ^ b` | Toggle bits, cancel paired values |
| NOT | `~a` | Flip all bits |
| Left shift | `a << k` | Multiply by 2^k |
| Right shift | `a >> k` | Divide by 2^k (signed) |
| Unsigned right | `a >>> k` | Divide by 2^k (unsigned) |
| Check kth bit | `(a >> k) & 1` | — |
| Set kth bit | `a \| (1 << k)` | — |
| Clear kth bit | `a & ~(1 << k)` | — |
| Lowest set bit | `a & (-a)` | Isolate rightmost 1 |
| Remove lowest | `a & (a - 1)` | Count set bits (Kernighan) |

---

## Single Number

> **U:** Non-empty array; every element appears exactly twice except one; return the element that appears once; O(n) time, O(1) space required.
> **M:** "Duplicate detection, XOR trick" → XOR all elements: a^a=0 (duplicates cancel), 0^x=x (unique survives)
> **R:** `[2,2,1]`: 0^2=2; 2^2=0; 0^1=1 → `1` ✓ · Edge: `[1]`→1; `[4,1,2,1,2]`→4 ✓

**Problem:** Given a non-empty array of integers where every element appears twice except for one, find that single element. Your solution must run in O(n) time and O(1) extra space.

**XOR cancels duplicates.** `a ^ a = 0`, `a ^ 0 = a`.

```java
public int singleNumber(int[] nums) {
    int result = 0;
    for (int n : nums) result ^= n;
    return result;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Single Number II | Medium | Every element appears 3× except one — bit counter mod 3 |
| Single Number III | Medium | Two unique elements — XOR then split on set bit |
| Find the Difference | Easy | Same XOR trick: find the extra letter added to t |
| Missing Number | Easy | XOR indices and values — missing number survives |

---

## Number of 1 Bits (Hamming Weight)

> **U:** 32-bit unsigned integer; return count of set bits (1s); in Java, treat as unsigned (use `n != 0` not `n > 0` to avoid sign issues).
> **M:** "Count set bits" → Kernighan: n &= (n-1) removes lowest set bit each iteration; loop count = number of 1s
> **R:** n=11 (1011₂): 1011→1010 (count=1); 1010→1000 (count=2); 1000→0000 (count=3) → `3` ✓ · Edge: n=0→0; n=0xFFFFFFFF→32 ✓

**Problem:** Given a 32-bit unsigned integer, return the number of '1' bits (also known as the Hamming weight).

**Kernighan's algorithm:** `n & (n-1)` removes the lowest set bit each iteration.

```java
public int hammingWeight(int n) {
    int count = 0;
    while (n != 0) { n &= (n - 1); count++; }
    return count;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Counting Bits | Easy | Return array of popcount for 0..n — DP with bit trick |
| Hamming Distance | Easy | XOR two numbers then count 1-bits in result |
| Reverse Bits | Easy | 32 iterations shift-and-OR instead of counting |
| Power of Two | Easy | A power of 2 has exactly one set bit: `n > 0 && (n & (n-1)) == 0` |

---

## Counting Bits

> **U:** Return array of length n+1 where ans[i] = number of 1-bits in i; 0 ≤ n ≤ 10^5; O(n) time and space required.
> **M:** "DP with bit pattern" → dp[i] = dp[i>>1] + (i&1): right-shift drops last bit (already computed), plus whether dropped bit was 1
> **R:** n=5: dp[0]=0, dp[1]=0+1=1, dp[2]=dp[1]+0=1, dp[3]=dp[1]+1=2, dp[4]=dp[2]+0=1, dp[5]=dp[2]+1=2 → `[0,1,1,2,1,2]` ✓ · Edge: n=0→[0] ✓

**Problem:** Given an integer n, return an array ans of length n + 1 such that for each i (0 ≤ i ≤ n), ans[i] is the number of 1's in the binary representation of i.

**DP with bit trick.** `dp[i] = dp[i >> 1] + (i & 1)`.

```java
public int[] countBits(int n) {
    int[] dp = new int[n + 1];
    for (int i = 1; i <= n; i++) dp[i] = dp[i >> 1] + (i & 1);
    return dp;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of 1 Bits | Easy | Same count for a single number — Kernighan O(k) |
| Binary Watch | Easy | Generate times where hours + minutes have ≤ n bits set |
| Sum of Two Integers | Medium | Bit manipulation without arithmetic — XOR + carry |
| Reverse Bits | Easy | Reverse bit order, not count — shift loop 32 times |

---

## Reverse Bits

> **U:** 32-bit unsigned integer; return integer formed by reversing all 32 bits (not just significant bits); treat as unsigned throughout.
> **M:** "Reverse bit order" → Shift result left and OR in last bit of n; shift n right; repeat exactly 32 times
> **R:** n=43261596 (00000010100101000001111010011100₂): reversed → 00111001011110000010100101000000₂ = `964176192` ✓ · Edge: n=0→0; n=1→2^31 ✓

**Problem:** Reverse the bits of a given 32-bit unsigned integer and return the result as an unsigned integer.

**Swap bit by bit from both ends.**

```java
public int reverseBits(int n) {
    int result = 0;
    for (int i = 0; i < 32; i++) {
        result = (result << 1) | (n & 1);
        n >>= 1;
    }
    return result;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of 1 Bits | Easy | Count set bits instead of reversing order |
| Reverse Integer | Medium | Reverse decimal digits with overflow check — no bit tricks |
| Bitwise AND of Numbers Range | Medium | Common prefix of all numbers in [m, n] |
| Power of Two | Easy | Check single bit set: `n > 0 && (n & (n-1)) == 0` |

---

## Missing Number

> **U:** Array of n distinct numbers in range [0, n]; exactly one number is missing; return it; O(n) time, O(1) space preferred.
> **M:** "Duplicate/missing detection, XOR trick" → XOR all indices 0..n and all values; pairs cancel leaving the missing number
> **R:** `[3,0,1]`: n=3; init result=3; XOR 0^3=3, 1^0=2, 2^1=3, (n=3 already in result) → missing=`2` ✓ · Alt: sum formula n*(n+1)/2 - sum(nums) ✓

**Problem:** Given an array nums containing n distinct numbers in the range [0, n], return the one number in the range that is missing from the array.

**XOR all indices and values.** The number that doesn't cancel is the missing one.

```java
public int missingNumber(int[] nums) {
    int result = nums.length;
    for (int i = 0; i < nums.length; i++) result ^= i ^ nums[i];
    return result;
}
```

**Alternative (sum formula):** `n*(n+1)/2 - sum(nums)`.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Find the Duplicate Number | Medium | Only one duplicate in [1..n] — Floyd's cycle detection O(1) space |
| Find All Numbers Disappeared in an Array | Medium | Multiple missing — mark visited by negating at index |
| First Missing Positive | Hard | Missing positive integer — O(n) time, O(1) space with index tricks |
| Single Number | Easy | Same XOR cancel-pairs principle |

---

## Sum of Two Integers (No + or -)

> **U:** Given two integers a and b; compute a+b without using + or − operators; handles negative numbers via two's complement; no overflow concern stated.
> **M:** "Add without + or −" → XOR gives sum without carry; AND<<1 gives carry; repeat until carry is 0
> **R:** a=1(01), b=3(11): XOR=10=2, carry=(01&11)<<1=10=2; XOR=00=0, carry=(10&10)<<1=100=4; XOR=100=4, carry=0 → `4` ✓ · Edge: a=0→b; negative works via two's complement ✓

**Problem:** Given two integers a and b, return the sum of the two integers without using the operators + and −.

**XOR gives sum without carry; AND + left shift gives carry. Repeat until no carry.**

```java
public int getSum(int a, int b) {
    while (b != 0) {
        int carry = a & b;
        a ^= b;           // sum without carry
        b = carry << 1;   // carry shifted left
    }
    return a;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Add Binary | Easy | Same carry logic in base 2 strings instead of integers |
| Counting Bits | Easy | Count set bits — uses same bit-operation vocabulary |
| Single Number | Easy | XOR to cancel pairs — same XOR identity: a^a=0 |
| Bitwise AND of Numbers Range | Medium | Extend bit-operation reasoning to a range |

---

## Reverse Integer

> **U:** 32-bit signed integer; reverse digits; return 0 if result overflows [-2^31, 2^31-1]; leading zeros vanish after reversal (e.g., 120 → 21).
> **M:** "Digit extraction with overflow check" → Extract last digit via %10, build result; check overflow BEFORE multiplying by 10
> **R:** x=123: digit=3,x=12,res=3; digit=2,x=1,res=32; digit=1,x=0,res=321 → `321` ✓ · Edge: x=-120→-21; x=1000000003→overflow→`0` ✓

**Problem:** Given a signed 32-bit integer x, return x with its digits reversed. If reversing x causes the value to go outside the signed 32-bit integer range [-2³¹, 2³¹ - 1], return 0.

**Extract last digit, build result, check for overflow.**

```java
public int reverse(int x) {
    int result = 0;
    while (x != 0) {
        int digit = x % 10;
        x /= 10;
        if (result > Integer.MAX_VALUE / 10 || (result == Integer.MAX_VALUE / 10 && digit > 7)) return 0;
        if (result < Integer.MIN_VALUE / 10 || (result == Integer.MIN_VALUE / 10 && digit < -8)) return 0;
        result = result * 10 + digit;
    }
    return result;
}
```

**Overflow check:** `Integer.MAX_VALUE = 2147483647` ends in 7; `Integer.MIN_VALUE = -2147483648` ends in -8.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Palindrome Number | Easy | Same digit extraction — check if digits read same both ways |
| String to Integer (atoi) | Medium | Parse integer from string with leading spaces and overflow check |
| Reverse Bits | Easy | Reverse bit order instead of decimal digits |
| Plus One | Easy | Increment digit array — carry propagation left |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Number of 1 Bits — do you know a faster method than checking each bit?"*
   → Brian Kernighan's algorithm: `n &= (n - 1)` removes the lowest set bit each time. Loop runs exactly as many times as there are 1s. For sparse bit patterns (few 1s), this is faster.

2. *"Counting Bits — why is `dp[i] = dp[i >> 1] + (i & 1)` correct?"*
   → Right-shifting `i` by 1 drops the last bit. The number of 1s in `i >> 1` is already computed. We just add whether the dropped last bit was a 1 (`i & 1`). This builds up the table in O(n) using already-computed results.

3. *"Sum of Two Integers without +/- — when does the loop terminate?"*
   → When carry becomes 0. The XOR gives the sum without carry; AND+shift gives the carry. After at most 32 iterations the carry must be 0 (carry can only involve higher bits). Practical worst case: `1 + (-1)` converges in 32 iterations.

4. *"Reverse Bits — could you precompute for speed?"*
   → For repeated calls: precompute reversed values for all 8-bit chunks (256 entries). For any 32-bit int, split into four bytes, reverse each using the lookup, then combine in reversed byte order. O(1) per call after O(256) precompute.

5. *"Missing Number — there are three approaches (XOR, sum formula, sort). What are their space complexities?"*
   → XOR: O(1) extra. Sum formula: O(1) extra. Sort: O(1) if in-place, but mutates input. HashSet: O(n). XOR is the most elegant: XOR all indices and all values; duplicates cancel.

**Bit trick reference:**

| Operation | Code |
|---|---|
| Check if bit i is set | `(n >> i) & 1` |
| Set bit i | `n |= (1 << i)` |
| Clear bit i | `n &= ~(1 << i)` |
| Toggle bit i | `n ^= (1 << i)` |
| Remove lowest set bit | `n &= (n - 1)` |
| Isolate lowest set bit | `n & (-n)` |
| Check power of 2 | `n > 0 && (n & (n-1)) == 0` |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Single Number II (appears 3x) | Medium | Bit counter mod 3 — count each bit position |
| Bitwise AND of Numbers Range | Medium | Common prefix of bits in [m, n] |
| Maximum XOR of Two Numbers | Medium | Trie of binary representations |
| Subsets (bit-based) | Medium | Each i from 0 to 2^n represents a subset |
| Power of Two / Three / Four | Easy | `n > 0 && (n & (n-1)) == 0` patterns |

---

## Pattern Recognition

```
"Count set bits"                    → Kernighan n &= (n-1) or dp[i>>1]+(i&1)
"Add without + or -"                → XOR (sum) + AND<<1 (carry), loop until carry=0
"Find unique element (rest appear twice)" → XOR all — pairs cancel
"Reverse bit order"                 → Shift + OR, 32 times
"Number with specific bit property" → Isolate/check bits with masks
"All subsets of a set"              → Enumerate 0 to 2^n - 1 (each bit = element in/out)
```
