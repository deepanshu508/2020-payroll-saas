# 2020 Technologies — Multi-Tenant Indian HRMS & Payroll SaaS

A production-ready, Kredily-inspired enterprise HRMS & Payroll platform for
**2020 Technologies** (`app.2020technologies.in`). Built as a clean monorepo
with a Next.js 15 frontend and an Express + Prisma backend, designed to run
immediately on local SQLite and scale to PostgreSQL in production.

```
payroll/
├── frontend/   Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui + TanStack Table
├── backend/    Node.js + Express + TypeScript + Prisma + PostgreSQL/SQLite
└── README.md
```

---

## 1. Feature overview

| Area | Modules |
| --- | --- |
| Overview | Dashboard with KPI cards, setup progress, attendance snapshot, quick access, pending approvals |
| Core HR | Onboarding (Hire-to-Pay), People directory, Company Profile, My Profile |
| Time & Attendance | Attendance register, Leave management, Holiday Calendar |
| Payroll & Compliance | Multi-step Run Payroll, Salary Structures, Statutory & Tax (PF/ESIC/PT/TDS), Expenses |
| Talent & Insights | Performance, Workforce Reports |
| Administration | Subscription & Billing, Settings |
| Platform | Multi-tenant, role mode toggle (HR Admin / Employee Self-Service), ⌘K search, right utility rail |

---

## 2. Prerequisites

- Node.js 20+
- npm 10+
- (Optional, for production) PostgreSQL 14+ — or use SQLite for instant local runs

---

## 3. Backend setup

```bash
cd backend
cp .env.example .env          # DATABASE_URL defaults to SQLite: file:./dev.db
npm install
npx prisma generate
npx prisma db push            # creates tables on SQLite with zero migration setup
npm run prisma:seed           # seeds tenant, employees, salary, payroll, holidays
npm run dev                   # starts API on http://localhost:4000
```

> **Production (PostgreSQL):** set `DATABASE_URL` in `.env` to a Postgres DSN,
> change the Prisma `provider` to `"postgresql"` in `prisma/schema.prisma`, then
> run `npx prisma migrate dev --name init`.

### Environment variables (`backend/.env`)

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | API port | `4000` |
| `DATABASE_URL` | Prisma connection string | `file:./dev.db` |
| `JWT_SECRET` | Auth signing secret | `change-me-in-production` |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CORS_ORIGIN` | Comma-separated allowed frontend origins | `https://app.2020technologies.in, https://payroll.2020technologies.in, https://2020technologies.in, http://localhost:3000` |
| `API_DOMAIN` | Public API domain | `api.2020technologies.in` |

### API routes (all tenant-scoped via `X-Tenant-Domain` header)

```
GET    /health
GET    /health
POST   /api/auth/login           email/password (or demo role) → JWT + tenant
POST   /api/auth/logout          writes sign-out audit event
GET    /api/auth/me              resolve the current session
GET    /api/employees            list (filters: department, status, search)
GET    /api/employees/:id
POST   /api/employees            create
PATCH  /api/employees/:id        (writes EMPLOYEE_UPDATED audit)
DELETE /api/employees/:id
GET    /api/payroll              list runs
GET    /api/payroll/preview      compute a month's gross/deductions/net
POST   /api/payroll              initiate a run
PATCH  /api/payroll/:id/status   Approve/Paid/Completed (audited)
GET    /api/attendance           by date
POST   /api/attendance           mark/upsert attendance
POST   /api/attendance/clock-in
POST   /api/attendance/clock-out
GET    /api/leave                list requests
POST   /api/leave                apply
PATCH  /api/leave/:id/status     Approve/Reject (audited)
GET    /api/statutory/filings
GET    /api/statutory/summary
GET    /api/expenses
POST   /api/expenses
GET    /api/audit-logs           immutable governance ledger (filterable)
```

### Demo login credentials

| Role | Email | Password |
| --- | --- | --- |
| HR Admin — Rajeev Sharma | `Salaryslips@2020technologies.in` | `demo1234` |
| Payroll Manager — Priyanka Deshmukh | `priyanka@2020technologies.in` | `demo1234` |
| Employee — Ananya Iyer | `ananya@2020technologies.in` | `demo1234` |

The `/login` page offers one-click demo role sign-in. Landing on `/dashboard`
while unauthenticated auto-bootstraps a demo HR Admin session.

---

## 4. Frontend setup

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev                   # http://localhost:3000
```

### Environment variables (`frontend/.env.local`)

| Variable | Description | Default |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public frontend URL | `http://localhost:3000` |
| `NEXT_PUBLIC_API_URL` | Backend API base | `http://localhost:4000` |

### Scripts

```bash
npm run dev         # dev server
npm run build       # production build
npm run start       # serve production build
npm run typecheck   # tsc --noEmit
npm run lint        # next lint
```

---

## 5. Design system

Enforced across the app via Tailwind tokens and shadcn primitives:

- **Canvas** `#F8FAFC`, **cards/sidebar** `#FFFFFF`, **hairlines** `1px #E2E8F0`.
- **Radii:** `rounded-lg` (8px) containers, `rounded-md` (6px) buttons/inputs, `rounded-full` for status pills only.
- **Color discipline:** neutral slate primary (`#0F172A`), secondary text (`#475569`), muted (`#64748B`), Deep Slate action buttons, Enterprise Royal Blue (`#2563EB`) only for active nav / links / focus.
- **Semantic pills:** Emerald `#15803D`/`#F0FDF4` (Paid/Approved), Amber `#B45309`/`#FFFBEB` (Pending), Red `#B91C1C`/`#FEF2F2` (Rejected/LOP).
- **Typography:** `Inter`, `13px` base, `11px` uppercase `tracking-wider` section headers, `font-variant-numeric: tabular-nums` on all figures.
- **Icons:** `lucide-react` at `1.5px` stroke.

---

## 6. Subdomain deployment guide

Target: `app.2020technologies.in` (frontend) + `api.2020technologies.in` (backend).

### 6.1 Frontend — Next.js (Vercel / Node server)

1. Configure `NEXT_PUBLIC_API_URL=https://api.2020technologies.in` in the build env.
2. Add the domain `app.2020technologies.in` to your hosting provider.
3. For a Node server (e.g. a VPS + PM2):
   ```bash
   cd frontend && npm run build && npm run start
   ```
   Reverse-proxy port `3000` behind Nginx with TLS (Let's Encrypt).

### 6.2 Backend — Express (Node server)

1. Set `DATABASE_URL` to production Postgres, `JWT_SECRET` to a strong value,
   `CORS_ORIGIN=https://app.2020technologies.in`, `API_DOMAIN=api.2020technologies.in`.
2. Build & run:
   ```bash
   cd backend && npm run build && npm run start
   ```
3. Nginx reverse proxy for `api.2020technologies.in`:
   ```nginx
   server {
     server_name api.2020technologies.in;
     location / {
       proxy_pass http://127.0.0.1:4000;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
     }
   }
   ```

### 6.3 Multi-tenancy routing

The API resolves tenants via the `X-Tenant-Domain` header. For multi-tenant
subdomains (e.g. `cars24.app.2020technologies.in`), configure a wildcard DNS
record (`*.app.2020technologies.in`) and set the header at the edge/proxy based
on the incoming `Host`, or have the frontend pass the current tenant's domain
in `X-Tenant-Domain`.

---

## 7. Verification checklist

- [ ] `npm run dev` in both `frontend` and `backend`.
- [ ] Backend `GET /health` returns `{ status: "ok" }`.
- [ ] `npm run prisma:seed` completes without error.
- [ ] Frontend loads `/dashboard`, `/people`, `/payroll` with live seed data.
- [ ] `npm run typecheck` (frontend) and `npm run typecheck` (backend) pass.
