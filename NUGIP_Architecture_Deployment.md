# National Unified Governance Intelligence Platform (NUGIP)
## Architecture & Deployment Guide

This document outlines the production-ready architecture, security protocols, and deployment strategies implemented for the NUGIP platform.

### 1. Updated Database Schema

The core relational database (PostgreSQL) has been expanded to support the 5-Level Authentication System and advanced AI intelligence layering.

**Core Models:**
*   `User`: Handles 5-level authentication (Citizen, Department Officer, Department Head, State Admin, National Admin). Includes `role`, `departmentId`, `jurisdictionId`, and standard auth fields.
*   `Grievance`: Expanded with AI intelligence fields:
    *   `predictedDepartment` (from AI Classification)
    *   `confidenceScore` (AI confidence level)
    *   `classificationExplanation` (Explainable AI keyword extraction)
    *   `severityScore` (0-100 severity grading)
    *   `slaRiskProbability` & `slaRiskFlag` (SLA breach prediction)
    *   `isDuplicate` & `duplicateClusterId` (Embedding similarity grouping)
*   `AnomalyEvent`: Tracks seasonal trend modeling, district spikes, and high-risk flags.
*   `AIAuditLog`: Immutable log of all AI automated decisions and manual overrides to ensure accountability.
*   `ActionLog` / `GrievanceStatusLog`: Tracks state changes and SLA escalations.

### 2. Updated API Route Structure

The Node.js (Express) backend routes have been restructured to support the new features while maintaining backward compatibility for existing `/api/grievances/` endpoints.

*   **Auth Routes** (`/api/auth/*`): JWT login, OTP verification for citizens.
*   **Grievance Routes** (`/api/grievances/*`): CRUD operations for complaints. Triggers asynchronous AI enrichment upon submission.
*   **AI Integration Routes** (`/api/ai/*`): Webhook receivers and proxy endpoints to the Python microservice.
*   **Governance Intelligence Analytics** (`/api/analytics/*`) - *RBAC Protected*:
    *   `/sla-compliance` (State/National Admin, Dept Head)
    *   `/officer-performance` (State/National Admin, Dept Head)
    *   `/department-benchmark` (State/National Admin)
    *   `/heatmap-data` (State/National Admin)
*   **Admin Routes** (`/api/admin/*`):
    *   `/anomalies` (System alerts & policy bottlenecks)

### 3. Folder Architecture for AI Microservices

The AI Intelligence Layer is decoupled into a highly scalable, independent Python FastAPI microservice.

```text
govTech/
├── ai-engine/                  # Python Microservice
│   ├── main.py                 # FastAPI application & route definitions
│   ├── requirements.txt        # Python dependencies (scikit-learn, fastapi, etc.)
│   ├── Dockerfile              # Containerization instructions for AI Engine
│   └── models/                 # (Future) Saved ML model weights (.pkl / .pt)
├── server/                     # Node.js Express Backend
│   ├── services/
│   │   ├── aiService.js        # Axios bridge to communicate with ai-engine
│   │   └── anomalyService.js   # Cron jobs for daily anomaly detection
│   └── ...
```

### 4. RBAC Middleware Implementation Structure

Role-Based Access Control is enforced centrally via Express middleware (`server/middlewares/authMiddleware.js`).

*   `verifyToken`: Validates the JWT, extracts user payload, and attaches it to the request (`req.user`).
*   `checkRole(allowedRoles)`: A factory middleware that verifies if `req.user.role` exists within the provided `allowedRoles` array.
*   **Implementation Example:**
    ```javascript
    router.get('/heatmap-data', verifyToken, checkRole(['SuperAdmin', 'StateAdmin', 'NationalAdmin']), analyticsController.getHeatmapData);
    ```

### 5. Deployment Guide (Docker-Based)

The system is fully containerized using Docker Compose for streamlined, unified deployment.

**Prerequisites:** Docker, Docker Compose

**Steps to Deploy:**
1.  Navigate to the project root: `cd govTech`
2.  Ensure `.env` files are configured in both `/server` and `/client`.
3.  Build and start all services in detached mode:
    ```bash
    docker-compose up -d --build
    ```

**Container Topology:**
*   `govtech_api`: Node.js Backend Server (Port 5000)
*   `nugip_ai_engine`: Python FastAPI Microservice (Port 8000)
*   `govtech_frontend`: React Vite Client (Port 3000/80)
*   `govtech_db`: PostgreSQL Database (Port 5432)
*   `govtech_redis`: Redis Cache (Port 6379)

### 6. Security Hardening Checklist

*   [x] **JWT Authentication**: Short-lived access tokens with secure validation.
*   [x] **RBAC Authorization**: Strict endpoint protection based on user hierarchy.
*   [x] **Audit Logging**: `AIAuditLog` tracking all automated predictions and manual overrides.
*   [x] **Data Privacy**: No Aadhaar or hyper-sensitive PII stored in plain text.
*   [x] **Password Security**: bcrypt hashing for all official accounts.
*   [x] **API Protection**: Helmet.js for security headers, express-rate-limit for DDOS protection.
*   [x] **Decoupled AI**: Internal microservice communication prevents public exposure of ML endpoints.

### 7. Scalability Plan for National Rollout

To support a national rollout handling millions of citizens and thousands of officers:

1.  **Kubernetes (K8s) Orchestration**: Migrate from `docker-compose` to Kubernetes to manage replica sets of the `govtech_api` and `nugip_ai_engine`.
2.  **Database Sharding & Replication**: Upgrade PostgreSQL to support Read Replicas (for the heavy analytical dashboards) and sharding by geographic region (State-wise).
3.  **Message Queues (Celery/RabbitMQ)**: Move synchronous AI Service calls to an asynchronous RabbitMQ or Kafka queue. Node.js publishes a "Grievance Created" event, and Celery workers in the Python layer consume it to perform heavy ML tasks without blocking the Node event loop.
4.  **Edge Caching**: Utilize Redis aggressively for caching Heatmap Data, SLA Benchmarks, and Department statistics to reduce database load.
5.  **S3 Object Storage**: Offload grievance attachments (images/PDFs) to AWS S3 or MinIO to keep the database and server disks lightweight.
