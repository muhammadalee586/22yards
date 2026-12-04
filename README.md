# 22 Yards — Indoor Cricket Booking & Pro-Shop Platform

Full-stack indoor cricket venue booking and cricket equipment commerce platform built with **Next.js 16.5 (React 19, TypeScript, Tailwind CSS v4)**, **Django 5 / Django REST Framework**, **Gunicorn**, **Neon PostgreSQL / MySQL 8.0**, and **Nginx**.

> **Live Deployment**
> - **Web Application (Next.js 16.5 on Vercel):** https://22yards-seven.vercel.app
> - **REST API Healthcheck (Django 5 DRF + Neon PostgreSQL on Vercel):** https://22yards-api-ten.vercel.app/api/health/

---

## System Architecture

```text
                        +----------------------------------+
   HTTP :80 ----------> |          Nginx 1.27 Gateway       |
                        |  server_tokens off | gzip | req   |
                        |  limit_req (/api/auth/, /api/)   |
                        +--------+----------------+--------+
                                 |                |
             /static/, /media/   |                |  / (SSR & App Assets)
          +----------------------+                +----------------------+
          v                                                              v
+-----------------------------+                            +-----------------------------+
|  Django 5 + DRF / Gunicorn  | <---- /api/* (least_conn)  |  Next.js 16.5 Standalone    |
|  3 Workers x 2 Threads      |       upstream pool        |  node server.js (:3000)     |
|  WhiteNoise + Row Locking   |                            |  Zustand + App Router       |
+-------------+---------------+                            +-----------------------------+
              |
              v
+-----------------------------+
|          MySQL 8.0          |
|  ACID + SELECT FOR UPDATE   |
|  (SQLite 3 supported in dev)|
+-----------------------------+
```

---

## Engineering Guarantees

### 1. Atomic Concurrency & Row Locking
- **Zero Double-Bookings (`bookings/views.py`):** Slot creation executes inside `transaction.atomic()`, acquires `Court.objects.select_for_update()`, computes pricing server-side from locked court rates, and locks candidate date-window rows (`Booking.objects.select_for_update()`) before overlap checks.
- **Deadlock-Free Inventory Deduction (`shop/views.py`):** Order checkout sorts cart line items by `product_id`, locks `Product` rows in ascending ID order (`select_for_update().order_by('id')`), validates availability/stock inside `transaction.atomic()`, bulk-creates `OrderItem` rows, and rolls back the entire transaction on any validation failure.
- **Transactional Rating Consistency:** Verified review create/update/delete operations lock the parent `Court` row and recompute `average_rating` and `total_reviews` atomically.

### 2. Four-Persona RBAC & Flow Integrity

| Surface / Capability | Guest | Player (`USER`) | Court Owner (`OWNER`) | Admin (`ADMIN`) |
|---|---|---|---|---|
| Discovery (`/`, `/courts`, `/courts/[id]`, `/shop`) | Browse, filter, inspect slots, add to cart | Full browse & cart access | Full browse & cart access | Full browse & cart access |
| Auth & Route Guards | Safe `?next=` gating to `/login` / `/register` | `/dashboard`; blocked from `/admin/*` | `/admin/*` scoped to own venues/bookings | Full `/admin/*` management access |
| Court Management (`/api/courts/`) | Read-only (`AllowAny`) | Read-only (`403` on write) | Create & mutate own courts (`IsObjectOwnerOrAdmin`) | Full CRUD across all venues |
| Bookings & Reviews (`/api/bookings/`, `/api/reviews/`) | `401` on bookings; read-only reviews | Own bookings only; review requires `COMPLETED` stay | View/complete/cancel bookings on own courts; cannot alter player reviews (`IsAuthorOrAdmin`) | Full queryset & status management |
| Shop Orders (`/api/orders/`) | Browse catalog only (`AllowAny`) | View & create own orders (`403` on `mark_paid`/delete) | View & create own orders | View all orders & trigger `mark_paid` |

- **Mass-Assignment Defense:** Every DRF serializer uses explicit `fields` allowlists and server-owned `read_only_fields` (`role`, `owner`, `user`, `total_price`, `total_amount`, `payment_status`, `status`).

### 3. Security, Performance & Anti-Fingerprinting
- **JWT & Rate Limiting:** Short-lived JWT access tokens (`15m`), rotating refresh tokens with blacklist invalidation (`rest_framework_simplejwt.token_blacklist`), DRF `AnonRateThrottle`, `UserRateThrottle`, and `ScopedRateThrottle` (`login`, `register`, `password_reset`, `booking`, `dj_rest_auth`), backed by edge `limit_req_zone` rules in Nginx.
- **N+1 Query Elimination:** List/detail querysets chain `select_related` and `prefetch_related` across courts, bookings, reviews, products, and orders.
- **Stack Hardening:** `poweredByHeader: false` in Next.js, `server_tokens off` and `proxy_hide_header X-Powered-By` in Nginx, neutral session/CSRF cookie names (`yards_sid`, `yards_csrftoken`), configurable `ADMIN_URL`, production-gated HTTPS/HSTS/`JSONRenderer` enforcement, and unthrottled DB-backed `GET /api/health/` (`SELECT 1`).

---

## Local Development Quickstart

### Prerequisites
- Python `3.12+`
- Node.js `20+` / `22+`

### 1. Backend (Django + SQLite Dev Mode)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# In backend/.env set DEBUG=True and DJANGO_TEST_SQLITE=1 for zero-config SQLite dev
python manage.py migrate
python manage.py seed_sample_data
python manage.py runserver 127.0.0.1:8000
```

### 2. Frontend (Next.js App Router)
```powershell
cd frontend
npm ci
copy .env.example .env.local
npm run dev
```
Open `http://localhost:3000` (API: `http://127.0.0.1:8000/api`).

---

## Verification & Testing

### Backend Checks & Test Suite (30 Tests)
```powershell
cd backend
$env:DJANGO_TEST_SQLITE = "1"
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\venv\Scripts\python.exe manage.py test -v 2
```

### Frontend Audit, Lint & Production Build
```powershell
cd frontend
npm audit
npm run lint
npm run build
```

---

## Production Deployment & Topologies

### Dual Production Topologies
- **Serverless Cloud Topology (Active Live Demo):** Vercel Edge/Node (Next.js 16.5 native adapter when `VERCEL=1`) + Vercel Python WSGI (`core.wsgi:application`, `CONN_MAX_AGE=0`) + Neon Serverless PostgreSQL (`DATABASE_URL`, `sslmode=require`, `conn_health_checks=True`).
- **Self-Hosted Container Topology:** `docker compose up --build -d` running Nginx `least_conn` gateway + Next.js Standalone (`node server.js`) + Gunicorn (`27.0.1`) + MySQL 8.0.

Configure the root environment before launching the self-hosted container stack:
```bash
cp .env.example .env
# Update SECRET_KEY, DB_PASSWORD, DB_ROOT_PASSWORD, ALLOWED_HOSTS, CORS_ALLOWED_ORIGINS, CSRF_TRUSTED_ORIGINS
docker compose up --build -d
```

To scale Gunicorn backend workers behind Nginx `least_conn` load balancing:
```bash
docker compose up --build -d --scale backend=3
```
