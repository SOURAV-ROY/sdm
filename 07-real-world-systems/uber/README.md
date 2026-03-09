# 🚗 System Design: Uber / Ride-Sharing

> Location-based, real-time matching at global scale.

---

## Step 1: Requirements

### Functional
- Rider requests a ride
- Match rider with nearby driver
- Real-time location tracking of driver
- Dynamic pricing (surge pricing)
- ETA calculation
- Route navigation

### Non-Functional
- 10M trips/day, 5M active drivers
- Location updates every 4 seconds
- Match should happen in < 3 seconds
- 99.99% uptime

---

## Step 2: Capacity

```
Location updates:
  5M active drivers × every 4 sec = 1.25M location writes/sec!

Matching requests:
  10M trips/day = ~115 trip requests/sec
```

---

## Step 3: Core Problem — Geospatial Matching

```
How do you find drivers within 2km of a rider efficiently?

NAIVE approach:
  SELECT * FROM drivers WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?
  ❌ Slow, no spatial indexing

SOLUTION: Geohash (or S2 cells like Uber uses)
  Divide the world into a grid of cells
  Each cell has a hash string: "9q8yy" = San Francisco area
  Encode lat/lng → geohash prefix
  
  Driver at (37.77, -122.41) → geohash "9q8yy"
  
  Find nearby drivers:
  1. Get geohash of rider location
  2. Find 8 neighboring cells
  3. Retrieve all drivers in those cells
  
  ✅ O(1) lookup from Redis!
```

---

## Step 4: Architecture

```
                         ┌─────────────────────┐
Driver App ─────────────►│                     │
Rider App  ─────────────►│    API Gateway      │
                         └──────────┬──────────┘
                                    │
        ┌───────────────────────────┼──────────────────────┐
        │                           │                      │
        ▼                           ▼                      ▼
┌──────────────┐          ┌──────────────────┐    ┌──────────────┐
│  Location    │          │  Trip Matching   │    │  Payment     │
│  Service     │          │  Service         │    │  Service     │
└──────┬───────┘          └────────┬─────────┘    └──────────────┘
       │                           │
       ▼                           ▼
┌──────────────────┐    ┌────────────────────────┐
│  Redis           │    │  Driver Offer Service  │
│  GeoHash Grid    │    │  (send offer to driver)│
│  driver→location │    └────────────────────────┘
└──────────────────┘               │
                                   ▼ WebSocket
                             ┌────────────┐
                             │  Drivers   │
                             └────────────┘
```

---

## Step 5: Location Update Flow

```
Every 4 seconds:
  Driver App ──► Location Service ──► Kafka
                                         │
                         ┌───────────────┘
                         ▼
                  Location Consumer
                         │
                 ┌───────┴───────┐
                 ▼               ▼
          Redis (current      Cassandra (historical
          location +          location trail for
          geohash index)      route/analytics)
```

---

## Step 6: Matching Flow

```
1. Rider submits trip request
   {origin: (37.77, -122.41), destination: (37.79, -122.39)}

2. Trip Matching Service:
   a. Calculate geohash of origin: "9q8yy"
   b. Find nearby geohash cells (radius 2km)
   c. REDIS: GEOPOS driver_locations within cells
   d. Filter: available drivers only
   e. Rank by: distance, rating, ETA

3. Offer sent to top 3 drivers (WebSocket):
   "Trip available, 0.5km away, $12 fare"

4. First driver accepts ──► Trip created
   Others ──► Offer cancelled

5. Rider notified of driver ETA
```

---

## Step 7: Surge Pricing

```
High demand zone detection:

Every 1 minute:
  Count trip_requests per geohash cell
  Count available drivers per geohash cell
  
  Surge multiplier = f(demand / supply)
  
  demand/supply = 1.0 → 1.0x normal price
  demand/supply = 2.0 → 1.5x surge
  demand/supply = 3.0 → 2.0x surge

Store surge multiplier per geohash in Redis
Display surge areas as heat map in rider app
```

---

## Step 8: Trip Lifecycle

```
REQUESTED ──► ACCEPTED ──► DRIVER_EN_ROUTE ──► ARRIVED ──► IN_TRIP ──► COMPLETED
     │             │               │                │           │           │
     ▼             ▼               ▼                ▼           ▼           ▼
  Matching    Driver notified  Location          Timer       Metering    Payment
  algorithm   via WebSocket    tracked           started     fare        processing
```

---

## 📊 Summary

| Component | Technology |
|---|---|
| Location Updates | Kafka + Redis GeoHash |
| Geospatial Index | Redis Geo (S2 Cells internally) |
| Driver ↔ App comms | WebSockets |
| Historical trips | Cassandra |
| Trip state machine | Redis + PostgreSQL |
| Route calculation | Google Maps API / OSRM |
| Surge pricing | Stream processing (Flink/Spark) |

**Key insight:** The geospatial indexing with geohash/S2 cells is the core performance trick. Without it, matching would require scanning millions of driver locations.
