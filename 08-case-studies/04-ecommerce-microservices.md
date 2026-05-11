# E-commerce Platform Microservices Architecture

An in-depth look at the microservices architecture for a scalable E-commerce platform, detailing the domain-driven design, service boundaries, and external dependencies.

## High-Level Architecture

The platform is divided into distinct domains to ensure separation of concerns, scalability, and maintainability. Below is a high-level overview of the communication between domains and external dependencies.

```mermaid
graph TD
    Client[Client Applications] --> API_GW[API Gateway / Load Balancer]

    API_GW --> CoreCommerce[Core Commerce Domain]
    API_GW --> SearchDiscovery[Search & Discovery Domain]
    API_GW --> Seller[Seller Domain]
    API_GW --> CustomerSupport[Customer & Support Domain]

    subgraph CoreCommerce [1. Core Commerce Domain]
        PS[Product Service]
        OS[Order Service]
        IBS[Inventory Backend Service]
        PC[Payment Controller]
        PBS[Payment Backend Service]
    end

    subgraph SearchDiscovery [2. Search & Discovery Domain]
        SS[Search Service]
        AS[Advanced Search]
    end

    subgraph Seller [3. Seller Domain]
        SBP[seller-backend-prod]
        SSV2[Seller Service V2]
        SBW[Seller Backend Worker]
        SABS[Seller Admin Backend Service]
        BUS[Bulk Uploader Service]
    end

    subgraph CustomerSupport [4. Customer & Support Domain]
        CSB[Customer Service Backend]
        CSBS[CS Backend Service]
        CBS[Chat Backend Service]
    end

    subgraph OpsLogistics [5. Operations & Logistics Domain]
        LSB[Logistics Service Backend]
        3PL[3PL Service Backend]
        FE[Fraud Engine]
    end

    subgraph FinanceReporting [6. Finance & Reporting Domain]
        ASB[Accounting Service Backend]
        RBS[Report Backend Service]
    end

    subgraph Infrastructure [7. Infrastructure & Cross-cutting]
        Auth[Auth Service Prod]
        NBS[Notifications Backend Service]
        IPBS[Image Processing Backend Service]
        LMS[Log Management Service]
        Admin[Admin Backend Service]
    end

    CoreCommerce --> Infrastructure
    Seller --> Infrastructure
    CustomerSupport --> Infrastructure

    CoreCommerce --> OpsLogistics
    CoreCommerce --> FinanceReporting

    subgraph External Dependencies
        PG[(PostgreSQL)]
        Redis[(Redis Cache)]
        Kafka[[Kafka Event Bus]]
        ES[(Elasticsearch)]
        SMS[SMS Gateway SSLWireless]
        Email[Email Gateway ZeptoMail]
    end

    Infrastructure -.-> PG
    Infrastructure -.-> Redis
    Infrastructure -.-> Kafka
    Infrastructure -.-> ES
    NBS -.-> SMS
    NBS -.-> Email
```

> [!NOTE]
> The architecture heavily relies on an event-driven approach (using Kafka) to decouple services, especially between the Core Commerce, Logistics, and Finance domains.

## Domain Breakdown

### 1. Core Commerce Domain

This domain handles the critical path for the shopping experience, from browsing products to checkout.

- **Product-Service**: Manages the product catalog, attributes, and categories.
- **Order-Service**: Handles the complete order lifecycle, state machine transitions, and orchestrates order fulfillment.
- **Inventory-Backend-Service**: Tracks stock levels accurately and prevents overselling.
- **Payment-Controller**: The primary entry point for client payment requests.
- **Payment-Backend-Service**: Integrates securely with external payment gateways to process transactions.

### 2. Search & Discovery Domain

Dedicated to helping users find products efficiently.

- **Search-Service**: Provides basic search functionality.
- **Advanced-Search**: Powers complex filtering, faceting, and AI-driven search capabilities (often backed by Elasticsearch).

### 3. Seller Domain

Manages the vendor side of the marketplace.

- **seller-backend-prod**: The main backend for the seller portal.
- **Seller-Service-V2**: Core logic for seller management and onboarding.
- **Seller-Backend-Worker**: Handles asynchronous background tasks for sellers (e.g., report generation, data processing).
- **Seller-Admin-Backend-Service**: Admin tools used internally to manage and moderate sellers.
- **Bulk-Uploader-Service**: Ingests and processes large data imports (like bulk product uploads) for sellers.

### 4. Customer & Support Domain

Focused on user management and customer satisfaction.

- **Customer-Service-Backend**: General customer account management, profiles, and preferences.
- **CS-Backend-Service**: Backend tooling for customer support ticketing and resolution.
- **Chat-Backend-Service**: Enables real-time communication between customers and support/sellers.

### 5. Operations & Logistics Domain

Handles the physical movement of goods and operational security.

- **Logistics-Service-Backend**: Internal logistics management for first-party fulfillment.
- **3PL-Service-Backend**: Integrates with Third-Party Logistics providers for outsourced shipping.
- **Fraud-Engine**: Conducts risk assessments and detects fraudulent transactions or activities.

### 6. Finance & Reporting Domain

Manages the money flow and business intelligence.

- **Accounting-Service-Backend**: Maintains financial records, seller payouts, and the general ledger.
- **Report-Backend-Service**: Generates business analytics, sales reports, and operational metrics.

### 7. Infrastructure & Cross-cutting Domain

Provides shared services and foundational capabilities used across all other domains.

- **Auth-Service-Prod**: Centralized Authentication and Authorization (handling JWTs, OAuth).
- **Notifications-Backend-Service**: Manages SMS and Email delivery to users.
- **Image-Processing-Backend-Service**: Handles media uploads, resizing, and CDN integration.
- **Log-Management-Service**: Centralized structured logging for observability and debugging.
- **Admin-Backend-Service**: Internal platform administration for global settings and user management.

## External Dependencies

The platform relies on several key external data stores and services:

- **PostgreSQL**: The primary relational database used for transactional consistency (e.g., Orders, Payments).
- **Redis**: Provides fast caching and session management to reduce database load.
- **Kafka**: The backbone for event-driven communication (pub/sub), allowing asynchronous processing between microservices.
- **Elasticsearch Stack**: Powers the Search & Discovery domain and provides log analysis capabilities.
- **SMS Gateway (SSLWireless)**: External provider for sending SMS notifications (OTPs, order updates).
- **Email Gateway (ZeptoMail)**: External provider for delivering transactional emails.
