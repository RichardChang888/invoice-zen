# InvoiceZen

InvoiceZen is a fresh invoice management system built with the same two-application structure as `stelliesmystellies`: a Spring Boot API, React/Vite web app, PostgreSQL database, Flyway migrations, and Docker Compose runtime.

## What it does

- Reusable client directory
- UserHub-backed company signup, login, profile management, and secure cookie sessions
- Strict company-level data isolation for every client, invoice, and dashboard query
- Explicit draft, sent, partially-paid, paid, credited, and void lifecycle rules
- Whole-number quantities, VAT after discounts, and server-authoritative totals
- Concurrency-safe sequential invoice and credit-note numbers
- Due-date validation and overdue tracking
- Dashboard for paid revenue, outstanding value, clients, and recent activity
- Responsive, original frontend with invoice and client creation flows
- Reusable business profile, banking details, tax defaults, and invoice prefix
- Secure company-logo upload with drag-to-crop, zoom, round/square presentation, and invoice/print branding
- Ten persistent print layouts with a company default and per-invoice override
- Immutable business/client snapshots and issued PDF documents
- Full and partial payment recording with live balances
- Server-side search, filtering, pagination, and currency-grouped dashboard totals
- Soft-archived clients, invoice audit activity, optimistic locking, and workspace PIN throttling

The old `skeleton` project was used only as a domain reference. JSF, BPMN workflows, batch tables, WhatsApp code, embedded binary logos, duplicated client fields, and unrelated framework modules were intentionally left out.

## Run with Docker

```bash
cp .env.example .env
docker compose up --build
```

Open http://localhost:3000. The API is available at http://localhost:8080/api. UserHub must also be running (the default integration URL is `http://localhost:8085`).

## Local development

Start PostgreSQL, then:

```bash
cd backend && mvn spring-boot:run
cd frontend && npm install && npm run dev
```

## Verification

```bash
cd backend && mvn test
cd frontend && npm run build
```

## API map

- `GET/POST /api/clients` (paged; supports `query`, `page`, and `size`)
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `PUT/DELETE /api/clients/{id}`
- `GET/POST /api/invoices` (paged; supports `query`, `status`, `page`, and `size`)
- `GET/PUT/DELETE /api/invoices/{id}`
- `PATCH /api/invoices/{id}/status`
- `GET /api/dashboard`
- `GET/PUT /api/company`
- `GET/PUT/DELETE /api/company/logo`
- `POST /api/invoices/{id}/payments`
- `POST /api/invoices/{id}/credit-notes`
- `GET /api/invoices/{id}/activity`
- `GET /api/invoices/{id}/document`

All protected endpoints use HttpOnly session cookies and CSRF protection. User identities and credentials live in UserHub; InvoiceZen stores only the UserHub user ID plus company-specific membership, role, active status, and application security state.
