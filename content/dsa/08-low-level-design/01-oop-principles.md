---
id: dsa-low-level-design-oop-principles
title: Low-Level Design (LLD) / Object-Oriented Design
slug: /dsa/low-level-design/oop-principles
track: dsa
prerequisites: []
minutes: 4
tags: []
---

# Low-Level Design (LLD) / Object-Oriented Design

System design = "design Twitter at 100M users" — distributed systems, components, tradeoffs.
LLD = "design the classes and interfaces for a parking lot" — OOP, design patterns, clean code.

Both are tested at senior level. LLD is asked at ~50-60% of senior loops (Amazon, Uber, startups).

---

## What's being evaluated

1. **Object modeling:** Can you identify the right entities and their relationships?
2. **Encapsulation:** Are class responsibilities clear and boundaries respected?
3. **Extensibility:** Would a new feature require hacking the design or cleanly extending it?
4. **Design patterns:** Do you apply patterns where appropriate — not to show off, but because they fit?
5. **API thinking:** Are your class interfaces clean — easy to use correctly, hard to use wrong?

---

## SOLID Principles (the foundation)

### S — Single Responsibility Principle
Each class has one reason to change.

**Bad:**
```java
class Order {
    void calculateTotal() { ... }
    void printReceipt() { ... }   // printing is not Order's job
    void saveToDatabase() { ... } // persistence is not Order's job
}
```

**Good:**
```java
class Order { void calculateTotal() { ... } }
class ReceiptPrinter { void print(Order order) { ... } }
class OrderRepository { void save(Order order) { ... } }
```

### O — Open/Closed Principle
Open for extension, closed for modification.

**Bad:** adding a new payment type requires editing existing code
```java
class PaymentProcessor {
    void process(String type, double amount) {
        if (type.equals("CREDIT")) { ... }
        else if (type.equals("DEBIT")) { ... }  // adding new type = edit this class
    }
}
```

**Good:** new payment type = new class, existing code unchanged
```java
interface PaymentMethod { void charge(double amount); }
class CreditCard implements PaymentMethod { ... }
class PayPal implements PaymentMethod { ... }

class PaymentProcessor {
    void process(PaymentMethod method, double amount) {
        method.charge(amount);
    }
}
```

### L — Liskov Substitution Principle
Subtypes must be substitutable for their base types without breaking the program.

**Classic violation:**
```java
class Rectangle { int width, height; void setWidth(int w) { ... } void setHeight(int h) { ... } }
class Square extends Rectangle {
    void setWidth(int w) { this.width = this.height = w; } // breaks rectangle contract
}
```

**Fix:** don't use inheritance when the subtype changes the parent's behavior — use composition or separate hierarchy.

### I — Interface Segregation Principle
Clients should not depend on interfaces they don't use.

**Bad:**
```java
interface Animal { void eat(); void fly(); void swim(); } // most animals can't fly
```

**Good:**
```java
interface Eater { void eat(); }
interface Flyer { void fly(); }
class Bird implements Eater, Flyer { ... }
class Fish implements Eater { ... }
```

### D — Dependency Inversion Principle
Depend on abstractions, not concretions.

**Bad:**
```java
class OrderService { MySQLOrderRepository repo = new MySQLOrderRepository(); }
```

**Good:**
```java
class OrderService {
    private final OrderRepository repo;
    OrderService(OrderRepository repo) { this.repo = repo; } // inject interface, not impl
}
```

---

## Composition vs Inheritance

**Rule of thumb:** prefer composition over inheritance.

Use inheritance when: the relationship is genuinely "is-a" and the subclass truly extends (not overrides) the parent.

Use composition when: you want to reuse behavior, but the relationship is "has-a" or "uses-a".

```java
// Inheritance (use sparingly)
class Animal { void breathe() { ... } }
class Dog extends Animal { void bark() { ... } }  // Dog IS-A Animal ✓

// Composition (prefer)
class Engine { void start() { ... } }
class Car {
    private Engine engine;  // Car HAS-A Engine
    void startCar() { engine.start(); }
}
```

---

## Files in this section

| # | File | Contents |
|---|------|----------|
| 02 | [Design Patterns](02-design-patterns.md) | 8 essential patterns with Java code |
| 03 | [LLD Problems](03-lld-problems.md) | 10 canonical problems with class diagrams |
