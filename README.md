# ImprimePe — Production Management System

A full-stack production tracking system for a Peruvian printing company. Built as a university course integration project (Proyecto Curso Integrador 2).

---

## What it does

ImprimePe tracks print orders through sequential production stages — from **Design** → **Prepress** → **Printing** → **Finishing** → **Quality Control** → **Packaging** → **Delivery**.

The core business rule: **stages cannot be skipped**. The system enforces strict sequential progression using database transactions with `SELECT ... FOR UPDATE` to prevent race conditions on concurrent requests.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Client (Browser)                       │
│                   React Dashboard (Phase 7)                 │
└─────────────────────────┬───────────────────────────────────┘
                          │ HTTP + JWT
┌─────────────────────────▼───────────────────────────────────┐
│                    Express.js API                           │
│                                                             │
│  ┌──────────┐  ┌────────────┐  ┌──────────────────────┐    │
│  │  Routes  │→ │Controllers │→ │      Services        │    │
│  │          │  │(HTTP only) │  │  (Business Logic)    │    │
│  └──────────┘  └────────────┘  └──────────┬───────────┘    │
│                                           │                 │
│  ┌────────────────────────────────────────▼───────────┐    │
│  │                Sequelize ORM                        │    │
│  │         (Models + Associations + Transactions)      │    │
│  └────────────────────────────────────────┬───────────┘    │
└───────────────────────────────────────────┼─────────────────┘
                                            │ SQL
┌───────────────────────────────────────────▼─────────────────┐
│                       MySQL 8.0                             │
│                    10 tables + users                        │
└─────────────────────────────────────────────────────────────┘
```

---

## Database Schema

| Table | Description |
|---|---|
| `clients` | Companies that place orders |
| `orders` | Print orders (status auto-updated by tracking) |
| `order_items` | Line items per order (e.g. 500 business cards) |
| `production_stages` | Workflow steps in sequence_order |
| `order_tracking` | **Core table** — actual execution history |
| `machines` | Printing/cutting machines |
| `operators` | Production staff |
| `production_schedule` | Planned schedule (for planning only) |
| `inventory_materials` | Paper, ink, toner stock |
| `inventory_movements` | Stock changes (in/out) |
| `users` | System users with roles (admin/supervisor/operator) |

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Get JWT token |
| `GET` | `/api/orders` | Public | Paginated order list (filterable) |
| `GET` | `/api/orders/:id` | Public | Order with full tracking history |
| `POST` | `/api/orders` | admin, supervisor | Create a new order |
| `POST` | `/api/tracking` | All roles | Advance order to next stage |
| `GET` | `/api/orders/:id/tracking` | Public | Full tracking history |
| `GET` | `/api/production/current` | Public | Active orders + current stage |
| `GET` | `/api/analytics/delays` | Public | Delayed orders report |
| `GET` | `/api/health` | Public | DB status, memory, cache stats |
| `GET` | `/api/docs` | Public | Swagger UI |

---

## Data Flow: Advancing a Stage

```
POST /api/tracking
  { orderId: 1, stageId: 2, operatorId: 5, machineId: 3 }

    │
    ▼
  [Auth Middleware]  — verify JWT, attach req.user
    │
    ▼
  [Validate]         — Joi schema check (orderId required, etc.)
    │
    ▼
  [trackingController.advanceToStage()]
    │
    ▼
  [trackingService.advanceToStage()]
    ├── BEGIN TRANSACTION (with FOR UPDATE lock on tracking records)
    ├── 1. Order exists & not delivered/cancelled?
    ├── 2. Stage exists & is active?
    ├── 3. Operator exists & is active? (if provided)
    ├── 4. Machine exists & not inactive/maintenance? (if provided)
    ├── 5. Stage sequence valid? (no skipping allowed)
    ├── 6. Mark current in_progress stage → completed
    ├── 7. Create new tracking record (status: in_progress)
    ├── 8. Update order.status (in_production / quality_check / ready / delivered)
    ├── COMMIT
    │
    ├── Invalidate cache: orders:*, production:current, analytics:delays
    └── Queue job: stage-advanced-notification (fire-and-forget)
```

---

## Key Design Decisions

| Decision | Why |
|---|---|
| `order_tracking` is source of truth | `production_schedule` is for planning. Actual execution always reads from `order_tracking` |
| `SELECT ... FOR UPDATE` in transactions | Prevents race condition: two simultaneous POSTs to `/tracking` would both see "no stage" and both create stage 1 |
| Write-invalidate cache strategy | On any write → delete the cached key. Next read re-queries fresh data |
| Generic auth error message | Returns the same error for "user not found" and "wrong password" to prevent user enumeration |
| `defaultScope` excludes `passwordHash` | Password hash is never accidentally included in API responses |
| Stage sequence enforced in service | Business rule lives in one place — not split across controller and DB |
| Module-level `_finalStageCache` | The final stage (highest `sequence_order`) never changes at runtime — safe to cache indefinitely |

---

## Project Structure

```
Proyecto_Curso_Integrador_2/
├── database/
│   ├── imprimepe_schema.sql      # Full DDL (10 tables + comments)
│   ├── imprimepe_seed.sql        # Sample data for all tables
│   ├── imprimepe_queries.sql     # 7 analytical SQL queries
│   └── add_users_table.sql       # Users table + seed users
│
├── backend/
│   ├── server.js                 # Entry point (loads env, starts server)
│   ├── Dockerfile                # Multi-stage production Docker image
│   ├── .env.example              # Required environment variables
│   ├── jest.config.js            # Test configuration
│   │
│   ├── src/
│   │   ├── app.js                # Express setup (CORS, middleware, routes)
│   │   ├── config/
│   │   │   ├── database.js       # Sequelize instance
│   │   │   ├── env.js            # Joi env validation → typed config object
│   │   │   └── sequelize-cli.config.js
│   │   ├── models/               # 11 Sequelize models + associations
│   │   ├── services/             # Business logic (order, tracking, auth, ...)
│   │   ├── controllers/          # HTTP layer (thin — delegates to services)
│   │   ├── routes/               # Express routers
│   │   ├── middleware/           # auth (JWT), rateLimiter, validate, requestLogger
│   │   ├── validators/           # Joi schemas
│   │   ├── utils/                # AppError, Cache, logger, response helpers
│   │   ├── jobs/                 # In-process job queue + processors
│   │   ├── migrations/           # Sequelize CLI migrations
│   │   └── docs/                 # OpenAPI 3.0 spec (served at /api/docs)
│   │
│   └── __tests__/
│       ├── setup/env.setup.js    # Set process.env before test modules load
│       ├── unit/
│       │   ├── AppError.test.js
│       │   ├── cache.test.js
│       │   └── tracking.service.test.js
│       └── integration/
│           ├── auth.test.js
│           └── orders.test.js
│
└── docker-compose.yml            # Backend + MySQL orchestration
```

---

## Setup

### Option A — Local development

**Prerequisites:** Node.js 20+, MySQL 8.0, npm

```bash
# 1. Clone and install dependencies
cd backend
npm install

# 2. Create your .env file
cp .env.example .env
# Edit .env with your MySQL credentials and JWT secret

# 3. Create the database and load schema
mysql -u root -p < ../database/imprimepe_schema.sql
mysql -u root -p imprimepe_db < ../database/imprimepe_seed.sql
mysql -u root -p imprimepe_db < ../database/add_users_table.sql

# 4. Start the development server (auto-restarts on file changes)
npm run dev
```

API is available at: `http://localhost:3000`  
Swagger docs at: `http://localhost:3000/api/docs`

---

### Option B — Docker (recommended)

**Prerequisites:** Docker, Docker Compose

```bash
# 1. Copy the env file (Docker uses defaults if not set)
cp backend/.env.example backend/.env

# 2. Start everything (MySQL + backend)
docker-compose up -d

# 3. Check logs
docker-compose logs -f backend

# 4. Stop everything
docker-compose down

# 5. Reset database (WARNING: deletes all data)
docker-compose down -v
```

---

## Running Tests

```bash
cd backend
npm install  # Installs jest, supertest

# Run all tests
npm test

# Run with coverage report
npm run test:coverage

# Run in watch mode (re-runs on file changes)
npm run test:watch
```

Tests run with no database connection required — all DB calls are mocked.

---

## Database Migrations

```bash
cd backend

# Apply all pending migrations
npm run db:migrate

# Undo the last migration
npm run db:migrate:undo

# Run seed data
npm run db:seed
```

---

## Default Users (from seed data)

| Email | Password | Role |
|---|---|---|
| `admin@imprimepe.pe` | `Admin123!` | admin |
| `supervisor@imprimepe.pe` | `Admin123!` | supervisor |

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development` / `production` / `test` |
| `PORT` | No | Server port (default: 3000) |
| `DB_HOST` | Yes | MySQL host |
| `DB_PORT` | No | MySQL port (default: 3306) |
| `DB_NAME` | Yes | Database name |
| `DB_USER` | Yes | MySQL username |
| `DB_PASSWORD` | Yes | MySQL password |
| `JWT_SECRET` | Yes | Min 32 characters. Generate: `openssl rand -hex 32` |
| `JWT_EXPIRY` | No | Token lifespan (default: `8h`) |
| `CACHE_TTL_ORDERS` | No | Orders cache TTL in seconds (default: 300) |
| `CACHE_TTL_PRODUCTION` | No | Production cache TTL (default: 60) |
| `CACHE_TTL_ANALYTICS` | No | Analytics cache TTL (default: 600) |
| `FRONTEND_URL` | No | Allowed CORS origin(s) in production |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20 |
| Framework | Express.js 4 |
| ORM | Sequelize 6 |
| Database | MySQL 8.0 |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Validation | Joi |
| Logging | Winston |
| Testing | Jest + Supertest |
| Docs | Swagger UI (OpenAPI 3.0) |
| Container | Docker + Docker Compose |
