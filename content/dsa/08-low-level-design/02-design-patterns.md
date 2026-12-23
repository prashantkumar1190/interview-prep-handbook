---
id: dsa-low-level-design-design-patterns
title: Design Patterns — The 8 You Must Know
slug: /dsa/low-level-design/design-patterns
track: dsa
prerequisites: []
minutes: 7
tags: []
---

# Design Patterns — The 8 You Must Know

A pattern is a named solution to a recurring design problem.
In an interview, naming the pattern is worth 0 points. Applying it correctly is worth everything.

---

## Creational Patterns

### 1. Factory Method
**Problem:** You need to create objects but want to decouple the creation logic from the caller.
**When to use:** When the caller shouldn't know which concrete class to instantiate.

```java
// Without factory: caller knows too much
Notification n = new EmailNotification(user, message);

// With factory
interface Notification { void send(); }
class EmailNotification implements Notification { ... }
class SMSNotification implements Notification { ... }
class PushNotification implements Notification { ... }

class NotificationFactory {
    static Notification create(String channel, User user, String msg) {
        return switch (channel) {
            case "EMAIL" -> new EmailNotification(user, msg);
            case "SMS"   -> new SMSNotification(user, msg);
            case "PUSH"  -> new PushNotification(user, msg);
            default -> throw new IllegalArgumentException("Unknown channel: " + channel);
        };
    }
}

// Caller
Notification n = NotificationFactory.create("EMAIL", user, message);
n.send();
```

**LLD fit:** Notification system, payment processors, storage backends.

---

### 2. Builder
**Problem:** Constructing a complex object with many optional fields.
**When to use:** When constructors would have too many parameters (> 3–4 is a smell).

```java
class HttpRequest {
    private final String url;
    private final String method;
    private final Map<String, String> headers;
    private final String body;
    private final int timeoutMs;

    private HttpRequest(Builder b) {
        this.url = b.url; this.method = b.method; this.headers = b.headers;
        this.body = b.body; this.timeoutMs = b.timeoutMs;
    }

    static class Builder {
        private String url, method = "GET", body;
        private Map<String, String> headers = new HashMap<>();
        private int timeoutMs = 5000;

        Builder(String url) { this.url = url; }
        Builder method(String m) { this.method = m; return this; }
        Builder header(String k, String v) { headers.put(k, v); return this; }
        Builder body(String b) { this.body = b; return this; }
        Builder timeout(int ms) { this.timeoutMs = ms; return this; }
        HttpRequest build() { return new HttpRequest(this); }
    }
}

// Usage
HttpRequest req = new HttpRequest.Builder("https://api.example.com/data")
    .method("POST")
    .header("Authorization", "Bearer token")
    .body("{\"key\":\"value\"}")
    .build();
```

**LLD fit:** Any object with many optional fields. Config objects, query builders, test data.

---

### 3. Singleton
**Problem:** Exactly one instance of a class should exist.
**When to use:** Connection pools, config managers, caches.

```java
class ConnectionPool {
    private static volatile ConnectionPool instance;
    private final List<Connection> pool;

    private ConnectionPool() { pool = createConnections(10); }

    // Double-checked locking — thread-safe, lazy initialization
    static ConnectionPool getInstance() {
        if (instance == null) {
            synchronized (ConnectionPool.class) {
                if (instance == null) instance = new ConnectionPool();
            }
        }
        return instance;
    }

    Connection acquire() { ... }
    void release(Connection c) { ... }
}
```

**Tradeoff:** Singletons are global state — hard to test. Prefer dependency injection in production code.
In an interview, mention this tradeoff when you use it.

---

## Structural Patterns

### 4. Decorator
**Problem:** Add behavior to an object without modifying its class.
**When to use:** Logging wrappers, auth wrappers, caching wrappers around services.

```java
interface DataSource { void write(String data); String read(); }

class FileDataSource implements DataSource {
    void write(String data) { /* write to file */ }
    String read() { /* read from file */ return "data"; }
}

// Decorator base
abstract class DataSourceDecorator implements DataSource {
    protected DataSource wrapped;
    DataSourceDecorator(DataSource source) { this.wrapped = source; }
    public void write(String data) { wrapped.write(data); }
    public String read() { return wrapped.read(); }
}

// Concrete decorators: stack them
class EncryptionDecorator extends DataSourceDecorator {
    void write(String data) { wrapped.write(encrypt(data)); }
    String read() { return decrypt(wrapped.read()); }
}

class CompressionDecorator extends DataSourceDecorator {
    void write(String data) { wrapped.write(compress(data)); }
    String read() { return decompress(wrapped.read()); }
}

// Stack: file → encrypt → compress
DataSource ds = new CompressionDecorator(
    new EncryptionDecorator(
        new FileDataSource("data.txt")));
ds.write("hello");
```

**LLD fit:** Notification system (add retry decorator), API client (add logging decorator).

---

### 5. Adapter (Wrapper)
**Problem:** Incompatible interfaces need to work together.
**When to use:** Integrating a third-party library, legacy code, or external API.

```java
// Third-party payment gateway — interface you can't change
class StripeGateway { void chargeInCents(int cents, String cardToken) { ... } }

// Your internal interface
interface PaymentGateway { void charge(double amountUSD, String cardId); }

// Adapter
class StripeAdapter implements PaymentGateway {
    private StripeGateway stripe;
    StripeAdapter(StripeGateway s) { this.stripe = s; }

    public void charge(double amountUSD, String cardId) {
        int cents = (int)(amountUSD * 100);
        stripe.chargeInCents(cents, cardId);
    }
}
```

---

## Behavioral Patterns

### 6. Strategy
**Problem:** You have multiple algorithms for the same task and want to switch at runtime.
**When to use:** Sorting strategies, pricing rules, compression algorithms, routing logic.

```java
interface SortStrategy { void sort(int[] arr); }
class QuickSort implements SortStrategy { void sort(int[] arr) { ... } }
class MergeSort implements SortStrategy { void sort(int[] arr) { ... } }
class BubbleSort implements SortStrategy { void sort(int[] arr) { ... } }

class Sorter {
    private SortStrategy strategy;
    void setStrategy(SortStrategy s) { this.strategy = s; }
    void sort(int[] arr) { strategy.sort(arr); }
}

// Choose at runtime
Sorter s = new Sorter();
s.setStrategy(new QuickSort());
s.sort(data);                    // fast, in-place
s.setStrategy(new MergeSort());
s.sort(data);                    // stable sort
```

**LLD fit:** Uber surge pricing strategies, feed ranking algorithms, search scoring.

---

### 7. Observer (Event / Pub-Sub)
**Problem:** One object changes state; many others need to react without tight coupling.
**When to use:** Event systems, notification systems, UI data binding.

```java
interface Observer { void update(String event, Object data); }
interface Observable { void subscribe(Observer o); void notify(String event, Object data); }

class OrderService implements Observable {
    private List<Observer> observers = new ArrayList<>();

    public void subscribe(Observer o) { observers.add(o); }

    public void notify(String event, Object data) {
        for (Observer o : observers) o.update(event, data);
    }

    void placeOrder(Order order) {
        // ... save order
        notify("ORDER_PLACED", order);
    }
}

// Observers react independently
class EmailObserver implements Observer {
    void update(String event, Object data) {
        if ("ORDER_PLACED".equals(event)) sendConfirmationEmail((Order)data);
    }
}

class InventoryObserver implements Observer {
    void update(String event, Object data) {
        if ("ORDER_PLACED".equals(event)) decrementStock((Order)data);
    }
}

// Wire up
OrderService svc = new OrderService();
svc.subscribe(new EmailObserver());
svc.subscribe(new InventoryObserver());
svc.placeOrder(order);  // both observers fire
```

**LLD fit:** Notification system, order management, feed system.

---

### 8. Command
**Problem:** Encapsulate a request as an object — enables undo/redo, queuing, logging.
**When to use:** Text editors, task queues, transactional systems.

```java
interface Command { void execute(); void undo(); }

class TransferCommand implements Command {
    private Account from, to; private double amount;

    TransferCommand(Account from, Account to, double amount) {
        this.from = from; this.to = to; this.amount = amount;
    }

    void execute() { from.debit(amount); to.credit(amount); }
    void undo() { from.credit(amount); to.debit(amount); }
}

class CommandHistory {
    private Deque<Command> history = new ArrayDeque<>();

    void execute(Command cmd) { cmd.execute(); history.push(cmd); }
    void undo() { if (!history.isEmpty()) history.pop().undo(); }
}
```

---

## Pattern selection guide

| Situation | Pattern |
|-----------|---------|
| Many ways to do same thing, switch at runtime | Strategy |
| Add behavior without modifying class | Decorator |
| One change → many things react | Observer |
| Create objects without specifying exact class | Factory |
| Complex object with many optional fields | Builder |
| Exactly one instance | Singleton |
| Incompatible interfaces | Adapter |
| Undo/redo, task queuing | Command |
