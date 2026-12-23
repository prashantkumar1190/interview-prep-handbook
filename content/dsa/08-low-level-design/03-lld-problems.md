---
id: dsa-low-level-design-lld-problems
title: LLD Problems — 10 Canonical Problems
slug: /dsa/low-level-design/lld-problems
track: dsa
prerequisites: []
minutes: 11
tags: []
---

# LLD Problems — 10 Canonical Problems

These are the most common LLD problems in senior engineering interviews.
For each problem: requirements, class diagram, key design decisions.

---

## Problem 1: LRU Cache

**Asked at:** Amazon, Google, Meta, Microsoft

### Requirements
- `get(key)` → value or -1
- `put(key, value)` — evict LRU entry when capacity is full
- Both operations O(1)

### Design

The O(1) constraint forces a specific data structure combination:
- **HashMap** for O(1) lookup by key
- **Doubly linked list** for O(1) reordering (most/least recently used)

```
┌─────────────────────────────────────────────────────┐
│                    LRUCache                         │
│  capacity: int                                      │
│  map: HashMap<K, Node<K,V>>                         │
│  list: DoublyLinkedList<K,V>  (head=LRU, tail=MRU) │
├─────────────────────────────────────────────────────┤
│  get(key: K): V                                     │
│    node = map.get(key)                              │
│    if null → return -1                              │
│    list.moveToTail(node)   ← mark as most recent   │
│    return node.value                                │
│                                                     │
│  put(key: K, value: V): void                        │
│    if map.containsKey(key):                         │
│      map.get(key).value = value                     │
│      list.moveToTail(node)                          │
│    else:                                            │
│      node = new Node(key, value)                    │
│      map.put(key, node)                             │
│      list.addToTail(node)                           │
│      if map.size > capacity:                        │
│        lru = list.removeHead()   ← evict LRU       │
│        map.remove(lru.key)                          │
└─────────────────────────────────────────────────────┘
```

```java
class LRUCache<K, V> {
    private final int capacity;
    private final Map<K, Node<K,V>> map = new HashMap<>();
    private final DoublyLinkedList<K,V> list = new DoublyLinkedList<>();

    class Node<K,V> {
        K key; V value;
        Node<K,V> prev, next;
        Node(K k, V v) { key = k; value = v; }
    }

    public V get(K key) {
        if (!map.containsKey(key)) return null;
        Node<K,V> node = map.get(key);
        list.moveToTail(node);
        return node.value;
    }

    public void put(K key, V value) {
        if (map.containsKey(key)) {
            Node<K,V> node = map.get(key);
            node.value = value;
            list.moveToTail(node);
        } else {
            Node<K,V> node = new Node<>(key, value);
            map.put(key, node);
            list.addToTail(node);
            if (map.size() > capacity) {
                Node<K,V> lru = list.removeHead();
                map.remove(lru.key);
            }
        }
    }
}
```

**Follow-up:** How would you make this thread-safe?
> Wrap in `Collections.synchronizedMap` or use `ReentrantReadWriteLock` — read lock for `get`, write lock for `put`. Or use `LinkedHashMap` with `accessOrder=true` and `removeEldestEntry` override for a simpler implementation.

---

## Problem 2: Parking Lot

**Asked at:** Amazon, Uber, Lyft

### Requirements
- Multiple levels, each with spots of different types (Compact, Large, Handicapped)
- Vehicle types: Motorcycle, Car, Truck
- Motorcycle fits any spot; Car fits Compact/Large; Truck fits Large only
- `parkVehicle(vehicle)` → Spot or null
- `freeSpot(spot)` → void
- Track available spots per level

### Class Diagram

```
┌──────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   ParkingLot │1   *│      Level       │1   *│      Spot       │
│              │────▶│  floorNum: int   │────▶│  id: String     │
│  levels: []  │     │  spots: Spot[]   │     │  type: SpotType │
│              │     │                  │     │  isOccupied:bool│
│ park(Vehicle)│     │ park(Vehicle):   │     │  vehicle: Veh.  │
│ free(Spot)   │     │   Spot           │     │                  │
└──────────────┘     │ free(Spot): void │     └─────────────────┘
                     └──────────────────┘
                              │
                     ┌────────┴────────┐
                     │   SpotType(enum)│
                     │  COMPACT        │
                     │  LARGE          │
                     │  HANDICAPPED    │
                     └─────────────────┘

Vehicle hierarchy:
  Vehicle (abstract)
    ├── Motorcycle  (fits: COMPACT, LARGE, HANDICAPPED)
    ├── Car         (fits: COMPACT, LARGE)
    └── Truck       (fits: LARGE only)

Vehicle has: abstract boolean fitsInSpot(Spot spot)
```

```java
abstract class Vehicle {
    String licensePlate;
    abstract boolean fitsInSpot(Spot spot);
}

class Car extends Vehicle {
    boolean fitsInSpot(Spot spot) {
        return spot.type == SpotType.COMPACT || spot.type == SpotType.LARGE;
    }
}

class Spot {
    SpotType type;
    boolean isOccupied;
    Vehicle vehicle;

    boolean canFit(Vehicle v) { return !isOccupied && v.fitsInSpot(this); }
}

class Level {
    int floorNum;
    List<Spot> spots;

    Spot park(Vehicle v) {
        for (Spot s : spots) {
            if (s.canFit(v)) { s.isOccupied = true; s.vehicle = v; return s; }
        }
        return null;  // level full or no compatible spot
    }
}
```

**Key decision:** `fitsInSpot` logic lives in `Vehicle`, not in `Spot` — Vehicle knows its own constraints (OCP: adding new vehicle type = new class, not editing Spot).

---

## Problem 3: Vending Machine

**Asked at:** Goldman Sachs, Oracle, Infosys

### Requirements
- Items with price and quantity
- Insert coins, select item, dispense, return change
- States: Idle → HasMoney → Dispensing → Returning Change

### State Machine Design (Strategy pattern on states)

```
┌─────────────────────────────────────────────────────┐
│                   VendingMachine                    │
│  inventory: Map<String, Item>                       │
│  balance: double                                    │
│  state: VendingState                               │
├─────────────────────────────────────────────────────┤
│  insertCoin(amount) → state.insertCoin(this, amt)  │
│  selectItem(id)    → state.selectItem(this, id)    │
│  cancel()          → state.cancel(this)            │
└─────────────────────────────────────────────────────┘

interface VendingState {
    void insertCoin(VendingMachine m, double amount);
    void selectItem(VendingMachine m, String itemId);
    void cancel(VendingMachine m);
}

States:
  IdleState       → insertCoin transitions to HasMoneyState
  HasMoneyState   → selectItem transitions to DispensingState (if enough balance)
                  → cancel transitions to IdleState (return coins)
  DispensingState → dispense item, return change, → IdleState
```

```java
class HasMoneyState implements VendingState {
    public void selectItem(VendingMachine m, String itemId) {
        Item item = m.inventory.get(itemId);
        if (item == null || item.quantity == 0) {
            System.out.println("Item unavailable"); return;
        }
        if (m.balance < item.price) {
            System.out.println("Insert more coins"); return;
        }
        item.quantity--;
        m.balance -= item.price;
        m.setState(new DispensingState(item, m.balance));
    }
}
```

**Key decision:** State pattern eliminates if/else chains. Adding a new state = new class.

---

## Problem 4: Library Management System

**Asked at:** Microsoft, enterprise companies

### Requirements
- Books with copies (one ISBN, many physical copies)
- Members can borrow/return books
- Track due dates, fines for late returns
- Search by title, author, ISBN

```
┌──────────────┐     ┌──────────────┐     ┌───────────────┐
│    Library   │     │     Book     │     │  BookCopy     │
│              │1  *│  isbn: String│1  *│  copyId: String│
│ books: []    │────▶│  title: str  │────▶│  status: enum │
│ members: []  │     │  author: str │     │  dueDate: Date│
│              │     │  copies: []  │     └───────────────┘
│ borrow()     │     └──────────────┘
│ return()     │     ┌──────────────┐     ┌───────────────┐
│ search()     │     │    Member    │     │  Loan         │
└──────────────┘     │  memberId    │     │  copy: Copy   │
                     │  loans: []   │     │  member: Mbr. │
                     └──────────────┘     │  borrowDate   │
                                          │  dueDate      │
                                          └───────────────┘
```

```java
class Library {
    Map<String, Book> booksByISBN;
    Map<String, Member> members;
    Map<String, Loan> activeLoans;  // copyId → Loan

    BookCopy borrow(String memberId, String isbn) {
        Book book = booksByISBN.get(isbn);
        BookCopy copy = book.getAvailableCopy();
        if (copy == null) throw new NoAvailableCopyException();

        copy.setStatus(BORROWED);
        Loan loan = new Loan(copy, members.get(memberId), LocalDate.now());
        activeLoans.put(copy.copyId, loan);
        return copy;
    }

    double returnBook(String copyId) {
        Loan loan = activeLoans.remove(copyId);
        loan.copy.setStatus(AVAILABLE);
        return calculateFine(loan);  // 0 if on time
    }
}
```

---

## Problem 5: Hotel Booking System

**Asked at:** Booking.com, Airbnb, Amazon

### Requirements
- Rooms with types (Single, Double, Suite) and prices
- Book a room for date range
- Check availability for date range
- Cancel booking

```
┌──────────────┐     ┌──────────────────┐     ┌──────────────┐
│    Hotel     │     │      Room        │     │   Booking    │
│              │1  *│  roomNumber: int  │     │  roomId      │
│ rooms: []    │────▶│  type: RoomType  │     │  guestId     │
│ bookings: [] │     │  price: double   │     │  checkIn     │
│              │     │  bookings: []    │     │  checkOut    │
│ checkAvail() │     │                  │     │  status: enum│
│ book()       │     │ isAvailable(     │     └──────────────┘
│ cancel()     │     │   from, to): bool│
└──────────────┘     └──────────────────┘
```

```java
class Room {
    boolean isAvailable(LocalDate checkIn, LocalDate checkOut) {
        for (Booking b : bookings) {
            if (b.status == CONFIRMED &&
                !(checkOut.isBefore(b.checkIn) || checkIn.isAfter(b.checkOut))) {
                return false;  // date ranges overlap
            }
        }
        return true;
    }
}

class Hotel {
    List<Room> findAvailable(RoomType type, LocalDate in, LocalDate out) {
        return rooms.stream()
            .filter(r -> r.type == type && r.isAvailable(in, out))
            .collect(Collectors.toList());
    }
}
```

**Key decision:** Overlap check logic `!(checkOut <= b.checkIn || checkIn >= b.checkOut)` — a classic interval overlap test. Memorize it.

---

## Problem 6: Elevator System

**Asked at:** Microsoft, Apple, Uber

### Requirements
- Multiple elevators in a building
- Floor request from outside (up/down) or inside (destination)
- Dispatch the optimal elevator (closest, idle first)
- Direction-aware scheduling (SCAN algorithm)

```
┌──────────────┐     ┌───────────────────────────┐
│  Building    │     │         Elevator          │
│              │1  *│  id: int                   │
│ elevators: []│────▶│  currentFloor: int         │
│ dispatcher   │     │  direction: UP/DOWN/IDLE   │
│              │     │  requests: TreeSet<Integer>│
│ requestFloor │     │                            │
│ (floor, dir) │     │  addRequest(floor): void   │
└──────────────┘     │  step(): void (move one fl)│
                     └───────────────────────────┘

Dispatcher picks elevator with:
  1. Idle elevators: pick closest to request floor
  2. Moving elevators: pick one moving toward the floor
  3. Fallback: least loaded
```

```java
class ElevatorDispatcher {
    Elevator dispatch(int floor, Direction dir, List<Elevator> elevators) {
        // prefer idle elevators closest to floor
        return elevators.stream()
            .filter(e -> e.isIdle() || e.isMovingToward(floor, dir))
            .min(Comparator.comparingInt(e -> Math.abs(e.currentFloor - floor)))
            .orElse(leastLoaded(elevators));
    }
}

class Elevator {
    TreeSet<Integer> upRequests = new TreeSet<>();
    TreeSet<Integer> downRequests = new TreeSet<>(Comparator.reverseOrder());

    void step() {
        if (direction == UP && !upRequests.isEmpty()) {
            currentFloor = upRequests.first();
            upRequests.remove(currentFloor);
        } else if (direction == DOWN && !downRequests.isEmpty()) {
            currentFloor = downRequests.first();
            downRequests.remove(currentFloor);
        }
    }
}
```

---

## Problem 7: Chess Game

**Asked at:** Google, Jane Street, trading firms

### Requirements
- 8x8 board, two players
- Each piece has valid move rules
- Check, checkmate detection
- Turn enforcement

```
Piece hierarchy:
  Piece (abstract)
    ├── King
    ├── Queen
    ├── Rook
    ├── Bishop
    ├── Knight
    └── Pawn

Piece has:
  color: WHITE/BLACK
  position: Position(row, col)
  abstract List<Move> validMoves(Board board)

Board:
  grid: Piece[8][8]
  isInCheck(color): bool
  applyMove(Move): void
  isValidMove(Move): bool  // calls piece.validMoves + check test

Game:
  board: Board
  currentTurn: WHITE
  makeMove(from, to): void
    if board.isValidMove(from, to, currentTurn)
      board.applyMove(move)
      if board.isInCheck(currentTurn)  // self-check not allowed
        board.revertMove(move)
        throw IllegalMoveException
      currentTurn = opposite(currentTurn)
```

**Key decision:** `validMoves` lives in each `Piece` subclass (polymorphism). `isInCheck` is in `Board` — it needs the whole board state. Game orchestrates the flow.

---

## Problem 8: Ride-Sharing OOP Layer (Uber/Lyft)

**Asked at:** Uber, Lyft

### Requirements
- Riders request trips
- Drivers accept trips
- State machine: Requested → DriverAssigned → InProgress → Completed/Cancelled
- Rating after completion
- Surge pricing by area

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│    Rider     │     │    Driver    │     │     Trip     │
│  userId      │     │  driverId    │     │  tripId      │
│  rating: dbl │     │  rating: dbl │     │  rider       │
│  location    │     │  location    │     │  driver      │
│              │     │  isAvail:bool│     │  status      │
│ requestTrip()│     │  acceptTrip()│     │  origin      │
└──────────────┘     └──────────────┘     │  destination │
                                          │  fare: double│
                                          │  startTime   │
                                          │  endTime     │
                                          └──────────────┘

TripStatus: REQUESTED → DRIVER_ASSIGNED → IN_PROGRESS → COMPLETED | CANCELLED

FareCalculator (Strategy pattern):
  interface FareCalculator { double calculate(Trip trip); }
  class StandardFare implements FareCalculator { ... }
  class SurgeFare implements FareCalculator { ... }

DriverMatcher:
  findNearestAvailable(Location, List<Driver>): Driver
  — uses geospatial index (Geohash or S2)
```

---

## Problem 9: Order Management System

**Asked at:** Amazon, Flipkart, e-commerce companies

### Requirements
- Cart → Place order → Payment → Fulfillment → Delivery
- Multiple items per order
- Order cancellation before shipment
- Notifications at each state change

```
Order State Machine:
  CART → PLACED → PAYMENT_PENDING → PAID → PROCESSING → SHIPPED → DELIVERED
                                        ↘  CANCELLED (before SHIPPED)

Observer pattern for notifications:
  Order.placeOrder() → notifyObservers("ORDER_PLACED")
  Order.ship()       → notifyObservers("ORDER_SHIPPED")
  
  EmailNotifier, SMSNotifier, PushNotifier implement OrderObserver

class Order {
    String orderId;
    List<OrderItem> items;
    OrderStatus status;
    Customer customer;
    PaymentInfo payment;
    List<OrderObserver> observers;

    double calculateTotal() {
        return items.stream().mapToDouble(i -> i.price * i.quantity).sum();
    }

    void cancel() {
        if (status == SHIPPED || status == DELIVERED)
            throw new IllegalStateException("Cannot cancel after shipment");
        this.status = CANCELLED;
        notifyObservers("ORDER_CANCELLED");
    }
}
```

---

## Problem 10: Twitter Feed (OOP Layer)

**Asked at:** Meta, Twitter/X

### Requirements
- Users post tweets
- Follow/unfollow users
- Timeline: tweets from followed users, reverse chronological
- Like, retweet

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│     User     │     │    Tweet     │     │  Relationship│
│  userId      │1  *│  tweetId     │     │  followerId  │
│  username    │────▶│  content     │     │  followeeId  │
│  following   │     │  author: User│     │  createdAt   │
│  followers   │     │  likeCount   │     └──────────────┘
│              │     │  retweets    │
│ post(content)│     │  createdAt   │
│ follow(user) │     └──────────────┘
│ getTimeline()│
└──────────────┘

Timeline generation:
  Simple: collect tweets from all followed users, sort by time
  Production: pre-computed feed cache (fanout on write)

class User {
    Set<User> following;

    List<Tweet> getTimeline(int limit) {
        return following.stream()
            .flatMap(u -> u.tweets.stream())
            .sorted(Comparator.comparing(Tweet::getCreatedAt).reversed())
            .limit(limit)
            .collect(Collectors.toList());
    }
}
```

---

## LLD Interview Checklist

Before writing any code:

1. **Clarify requirements** — "Should I handle concurrent access?" "Are we ignoring persistence?" "What scale?"
2. **Define entities first** — What are the nouns in the system?
3. **Define relationships** — has-a, is-a, uses-a
4. **Define key operations** — What are the verbs? Those become methods.
5. **Pick the right patterns** — Only if they clearly fit
6. **Think about extensibility** — "If we added X requirement, what changes?"

**Common mistakes that tank LLD interviews:**
- Jumping to code before modeling entities
- God classes (one class doing everything)
- Using inheritance when composition fits better
- Forgetting the strategy pattern when "if/else on type" appears
- Not thinking about thread safety when asked about concurrency
