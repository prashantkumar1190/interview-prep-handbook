---
id: dsa-linear-structures-monotonic
title: Monotonic Stack & Queue
slug: /dsa/linear-structures/monotonic
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Monotonic Stack & Queue

## What It Is

A **monotonic stack** is a stack that maintains its elements in a strictly increasing or decreasing order. When you push a new element, you pop everything that violates the order first.

A **monotonic deque** does the same thing but supports efficient removal from both ends — used for sliding window maximum/minimum.

**Key insight:** when you pop an element because a new element is "better", you've found the answer for the popped element.

---

## Monotonic Stack

### Pattern: Next Greater Element

```java
// Daily Temperatures — for each day, how many days until a warmer day?
int[] dailyTemperatures(int[] temperatures) {
    int[] result = new int[temperatures.length];
    Deque<Integer> stack = new ArrayDeque<>();  // stores indices of "unanswered" days (decreasing temp order)

    for (int i = 0; i < temperatures.length; i++) {
        int temp = temperatures[i];
        // Pop all days that this day answers
        while (!stack.isEmpty() && temperatures[stack.peek()] < temp) {
            int idx = stack.pop();
            result[idx] = i - idx;  // days until warmer
        }
        stack.push(i);
    }

    return result;
}
// Remaining items in stack have no warmer day → result stays 0
```

**Trace example:** temps = [73, 74, 75, 71, 69, 72, 76, 73]
- Push index 0 (73). Stack: [0]
- 74 > 73 → pop 0, result[0] = 1-0 = 1. Push 1. Stack: [1]
- 75 > 74 → pop 1, result[1] = 2-1 = 1. Push 2. Stack: [2]
- 71 < 75 → push 3. Stack: [2, 3]
- 69 < 71 → push 4. Stack: [2, 3, 4]
- 72 > 69 → pop 4, result[4] = 5-4 = 1
- 72 > 71 → pop 3, result[3] = 5-3 = 2
- 72 < 75 → push 5. Stack: [2, 5]
- ...

### Pattern: Largest Rectangle in Histogram

The classic hard monotonic stack problem:

```java
int largestRectangle(int[] heights) {
    Deque<int[]> stack = new ArrayDeque<>();  // [index, height] — increasing order
    int maxArea = 0;

    for (int i = 0; i < heights.length; i++) {
        int h = heights[i];
        int start = i;
        while (!stack.isEmpty() && stack.peek()[1] > h) {
            int[] top = stack.pop();
            int idx = top[0], height = top[1];
            // This bar can't extend right past i (smaller bar blocks it)
            maxArea = Math.max(maxArea, height * (i - idx));
            start = idx;  // but it could extend left to idx
        }
        stack.push(new int[]{start, h});
    }

    // All remaining bars extend to the right end
    while (!stack.isEmpty()) {
        int[] top = stack.pop();
        maxArea = Math.max(maxArea, top[1] * (heights.length - top[0]));
    }

    return maxArea;
}
```

**Intuition:** a bar's maximum rectangle extends as far left and right as it remains the shortest bar. When you pop a bar (because a shorter bar arrived), you've determined its right boundary (current index) and its left boundary (what's now on top of the stack).

### Pattern: Trapping Rain Water

```java
int trap(int[] height) {
    Deque<Integer> stack = new ArrayDeque<>();  // decreasing heights
    int water = 0;

    for (int i = 0; i < height.length; i++) {
        int h = height[i];
        while (!stack.isEmpty() && height[stack.peek()] < h) {
            int bottom = stack.pop();
            if (stack.isEmpty()) break;
            int left = stack.peek();
            int width = i - left - 1;
            int depth = Math.min(height[left], h) - height[bottom];
            water += width * depth;
        }
        stack.push(i);
    }

    return water;
}
```

---

## Monotonic Deque

### Pattern: Sliding Window Maximum

A regular max-heap solution would be O(n log k). The deque solution is O(n):

```java
int[] maxSlidingWindow(int[] nums, int k) {
    List<Integer> result = new ArrayList<>();
    Deque<Integer> dq = new ArrayDeque<>();  // stores indices, elements in decreasing order

    for (int i = 0; i < nums.length; i++) {
        int n = nums[i];
        // Remove elements outside the window
        while (!dq.isEmpty() && dq.peekFirst() < i - k + 1) {
            dq.pollFirst();
        }

        // Remove smaller elements — they can never be max while n is in window
        while (!dq.isEmpty() && nums[dq.peekLast()] < n) {
            dq.pollLast();
        }

        dq.addLast(i);

        // Window is full — record maximum (always at front)
        if (i >= k - 1) {
            result.add(nums[dq.peekFirst()]);
        }
    }

    return result.stream().mapToInt(Integer::intValue).toArray();
}
```

**Trace example:** nums = [1,3,-1,-3,5,3,6,7], k = 3
- i=0: dq=[0] (val=1). Window not full.
- i=1: 3>1 → pop 0. dq=[1] (val=3). Window not full.
- i=2: -1<3 → keep. dq=[1,2] (vals=3,-1). Window full. max=nums[1]=3.
- i=3: -3<-1 → keep. dq=[1,2,3]. 1 still in window (3-3+1=1). max=nums[1]=3.
- i=4: 5>-3 pop 3, 5>-1 pop 2, 5>3 pop 1. dq=[4]. max=nums[4]=5.
- ...

**Key invariant:** the deque front is always the index of the maximum for the current window.

---

## Comparison Table

| Problem Type | Structure | Why |
|-------------|-----------|-----|
| Next greater element | Monotonic stack (increasing) | Pop when found |
| Next smaller element | Monotonic stack (decreasing) | Pop when found |
| Largest rectangle | Monotonic stack (increasing heights) | Pop determines right bound |
| Trapping rain water | Monotonic stack (decreasing) | Calculate water between walls |
| Sliding window max | Monotonic deque (decreasing) | Front = max, pop expired |
| Sliding window min | Monotonic deque (increasing) | Front = min, pop expired |

---

## The Unifying Pattern

Both monotonic stack and deque follow the same logic:

```
for each new element:
    while stack/deque is not empty AND condition(new_element, top/back):
        pop from top/back
        (optionally: record an answer for the popped element)
    push new element
```

The condition varies:
- "Next greater": pop while top < new
- "Sliding window max": pop while back < new (maintaining decreasing order)

---

## Pitfalls

**Pitfall 1: Storing values vs indices**
Most problems require the index to compute distances or window boundaries. Store indices and look up values.

**Pitfall 2: Forgetting to handle remaining elements**
After the main loop, elements remaining in a monotonic stack "never found their answer" — their result is typically 0 or infinity depending on the problem.

**Pitfall 3: Off-by-one in window expiry**
```java
// Element at index i is in window [i-k+1, i]
// Deque front is expired if: dq.peekFirst() < i - k + 1
while (!dq.isEmpty() && dq.peekFirst() < i - k + 1) {
    dq.pollFirst();
}
```

---

## Practice Problems

| Problem | Structure | Complexity |
|---------|-----------|------------|
| Daily Temperatures | Monotonic stack (increasing index by temp) | O(n) |
| Largest Rectangle in Histogram | Monotonic stack | O(n) |
| Trapping Rain Water | Two pointers (simpler) or monotonic stack | O(n) |
| Sliding Window Maximum | Monotonic deque | O(n) |
| Car Fleet | Sort + monotonic stack | O(n log n) |
| Next Greater Element I / II | Monotonic stack | O(n) |
