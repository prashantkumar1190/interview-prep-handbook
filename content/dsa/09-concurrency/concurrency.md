---
id: dsa-concurrency
title: Concurrency — Thread Safety, Locks, and Patterns
slug: /dsa/concurrency
track: dsa
prerequisites: []
minutes: 7
tags: []
---

# Concurrency — Thread Safety, Locks, and Patterns

Concurrency is tested at ~40% of senior backend loops. The focus is not on knowing every API —
it's on understanding why things break and how to prevent them.

---

## Core Mental Model

**Race condition:** Two threads read-modify-write the same shared state, and the final value depends on timing.

```java
// Broken counter — not thread-safe
class Counter {
    int count = 0;
    void increment() { count++; }  // read + increment + write = 3 ops, not atomic
}

// Two threads call increment() simultaneously:
// Thread A reads count = 5
// Thread B reads count = 5
// Thread A writes count = 6
// Thread B writes count = 6  ← lost update — should be 7
```

---

## Java Memory Model Basics

**Visibility:** One thread's writes are not automatically visible to other threads without synchronization.

**`volatile`:** Guarantees visibility — reads always go to main memory, not CPU cache.
Does NOT guarantee atomicity for compound operations (read-modify-write).

```java
volatile boolean shutdown = false;  // other threads see writes immediately

// volatile is enough here — single write, readers only check
class Worker extends Thread {
    public void run() {
        while (!shutdown) { doWork(); }  // sees latest value of shutdown
    }
}
```

**`synchronized`:** Guarantees both visibility AND mutual exclusion (atomicity).

```java
class ThreadSafeCounter {
    private int count = 0;

    synchronized void increment() { count++; }   // only one thread at a time
    synchronized int get() { return count; }
}
```

**`AtomicInteger`:** Lock-free atomicity via CPU compare-and-swap (CAS) — faster than synchronized for simple counters.

```java
AtomicInteger counter = new AtomicInteger(0);
counter.incrementAndGet();          // atomic, no lock
counter.compareAndSet(5, 10);       // only sets if current == 5
```

---

## Locks

### ReentrantLock

More flexible than `synchronized`: try-lock, timed lock, interruptible.

```java
class BankAccount {
    private double balance;
    private final ReentrantLock lock = new ReentrantLock();

    void transfer(BankAccount to, double amount) {
        lock.lock();
        try {
            balance -= amount;
            to.deposit(amount);
        } finally {
            lock.unlock();  // ALWAYS in finally — never skip unlock
        }
    }

    // Try-lock — non-blocking attempt
    boolean tryTransfer(BankAccount to, double amount) {
        if (lock.tryLock()) {
            try { balance -= amount; to.deposit(amount); return true; }
            finally { lock.unlock(); }
        }
        return false;  // couldn't acquire lock
    }
}
```

### ReadWriteLock

Multiple readers can hold the lock simultaneously; writers are exclusive.
Use when reads far outnumber writes.

```java
class Cache {
    private Map<String, String> data = new HashMap<>();
    private final ReadWriteLock rwLock = new ReentrantReadWriteLock();

    String get(String key) {
        rwLock.readLock().lock();    // multiple threads can read concurrently
        try { return data.get(key); }
        finally { rwLock.readLock().unlock(); }
    }

    void put(String key, String value) {
        rwLock.writeLock().lock();   // exclusive — blocks all readers/writers
        try { data.put(key, value); }
        finally { rwLock.writeLock().unlock(); }
    }
}
```

---

## Deadlock

**Four conditions for deadlock (all must hold):**
1. Mutual exclusion — resource held exclusively
2. Hold and wait — thread holds resource while waiting for another
3. No preemption — resources can't be forcibly taken
4. Circular wait — A waits for B, B waits for A

**Classic example:**
```java
// Deadlock: Thread 1 locks A then tries B; Thread 2 locks B then tries A
Thread 1: synchronized(lockA) { synchronized(lockB) { ... } }
Thread 2: synchronized(lockB) { synchronized(lockA) { ... } }
```

**Prevention — lock ordering:** Always acquire locks in the same global order.

```java
void transfer(Account from, Account to, double amount) {
    // Order by account ID — both threads will always try the lower ID first
    Account first  = from.id < to.id ? from : to;
    Account second = from.id < to.id ? to : from;

    synchronized(first) {
        synchronized(second) {
            from.balance -= amount;
            to.balance += amount;
        }
    }
}
```

**Detection:** `jstack` thread dump shows threads in `BLOCKED` state with cycles.
**Recovery:** timeout + rollback, or restart the deadlocked threads.

---

## Producer-Consumer Pattern

The canonical concurrency coordination problem: producers add work, consumers process it.

### With BlockingQueue (simplest, prefer this)

```java
BlockingQueue<Task> queue = new LinkedBlockingQueue<>(100);  // bounded

// Producer
class Producer implements Runnable {
    public void run() {
        while (running) {
            Task task = generateTask();
            queue.put(task);    // blocks if queue is full
        }
    }
}

// Consumer
class Consumer implements Runnable {
    public void run() {
        while (running || !queue.isEmpty()) {
            Task task = queue.poll(1, TimeUnit.SECONDS);  // blocks up to 1s
            if (task != null) process(task);
        }
    }
}
```

### With wait/notify (manual, understand but avoid)

```java
class BoundedBuffer<T> {
    private final Queue<T> buffer = new LinkedList<>();
    private final int capacity;

    synchronized void produce(T item) throws InterruptedException {
        while (buffer.size() == capacity) wait();  // while loop, not if!
        buffer.add(item);
        notifyAll();
    }

    synchronized T consume() throws InterruptedException {
        while (buffer.isEmpty()) wait();           // while loop, not if!
        T item = buffer.poll();
        notifyAll();
        return item;
    }
}
```

**Critical:** Always use `while`, not `if`, before `wait()`. The thread can wake spuriously
(without being notified) — recheck the condition after waking.

---

## Thread Pools and ExecutorService

Never create raw threads in production. Use thread pools.

```java
// Fixed thread pool — good for CPU-bound work
ExecutorService pool = Executors.newFixedThreadPool(
    Runtime.getRuntime().availableProcessors()
);

// Submit tasks
Future<Result> future = pool.submit(() -> expensiveComputation());
Result result = future.get();  // blocks until done

// Shutdown gracefully
pool.shutdown();
pool.awaitTermination(60, TimeUnit.SECONDS);
```

---

## CompletableFuture

Async composition without blocking threads.

```java
// Without CompletableFuture — synchronous, blocks thread
User user = fetchUser(userId);        // 50ms
Order order = fetchOrder(user);       // 50ms
// Total: 100ms

// With CompletableFuture — parallel
CompletableFuture<User> userFuture = CompletableFuture.supplyAsync(() -> fetchUser(userId));
CompletableFuture<Order> orderFuture = userFuture.thenApplyAsync(user -> fetchOrder(user));

// Or truly parallel (independent)
CompletableFuture<User> cf1 = CompletableFuture.supplyAsync(() -> fetchUser(userId));
CompletableFuture<Profile> cf2 = CompletableFuture.supplyAsync(() -> fetchProfile(userId));

CompletableFuture.allOf(cf1, cf2).thenRun(() -> {
    User user = cf1.join();
    Profile profile = cf2.join();
    // Both done, 50ms total
});

// Chain with error handling
CompletableFuture<Result> result = CompletableFuture
    .supplyAsync(() -> fetchData())
    .thenApply(data -> transform(data))
    .exceptionally(ex -> fallbackValue());
```

---

## Thread-Safe Collections

| Collection | Thread-Safe? | Use |
|-----------|-------------|-----|
| `HashMap` | No | Single-threaded |
| `Hashtable` | Yes (synchronizes all ops, slow) | Avoid — legacy |
| `Collections.synchronizedMap(new HashMap<>())` | Yes (synchronizes all ops) | Simple use |
| `ConcurrentHashMap` | Yes (fine-grained locking) | **Prefer this** |
| `CopyOnWriteArrayList` | Yes (copy on each write) | Read-heavy, rare writes |

**ConcurrentHashMap internals:** Java 8+ uses lock striping — 16 independent segments, so reads are lock-free and writes only lock the affected segment. Far faster than `synchronizedMap` under contention.

```java
ConcurrentHashMap<String, Integer> map = new ConcurrentHashMap<>();

// Atomic compute — read-modify-write without external synchronization
map.compute("key", (k, v) -> v == null ? 1 : v + 1);  // atomic
map.merge("key", 1, Integer::sum);                      // atomic increment
```

---

## Common Interview Questions

**Q: What's the difference between `synchronized` and `volatile`?**
> `volatile` only guarantees visibility (all threads see the latest write). `synchronized` guarantees both visibility AND mutual exclusion. For compound operations (check-then-act, read-modify-write), you need `synchronized` or atomic classes.

**Q: How would you implement a thread-safe singleton?**
```java
class Singleton {
    // Bill Pugh Singleton — lazy, thread-safe, no synchronization overhead
    private static class Holder {
        static final Singleton INSTANCE = new Singleton();
    }
    static Singleton getInstance() { return Holder.INSTANCE; }
}
```

**Q: What's a semaphore and when would you use it?**
```java
// Limit to N concurrent database connections
Semaphore dbSemaphore = new Semaphore(10);  // 10 permits

void queryDatabase() throws InterruptedException {
    dbSemaphore.acquire();   // wait for a permit
    try { executeQuery(); }
    finally { dbSemaphore.release(); }  // always release
}
```

**Q: How do you detect a race condition in code review?**
Look for:
1. Shared mutable state (class fields, shared objects)
2. No synchronization around compound operations
3. `if (condition) { action }` patterns where both steps access shared state
4. Lazy initialization without synchronization (`if (instance == null) instance = new Foo()`)
5. Reading a field multiple times when another thread could modify it between reads

---

## Concurrency vs Parallelism

| | Concurrency | Parallelism |
|--|-------------|-------------|
| Definition | Multiple tasks make progress (may interleave on 1 CPU) | Multiple tasks run simultaneously (requires multiple CPUs) |
| Goal | Responsiveness, utilization | Speed, throughput |
| Example | Web server handling 1000 requests | Matrix multiply across 8 cores |
| Java | Threads, CompletableFuture, coroutines | ForkJoinPool, parallel streams |
