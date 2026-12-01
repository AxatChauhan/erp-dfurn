# D'furn Modular Systems ERP - Knowledge Transfer & Session Handoff

> [!IMPORTANT]
> **Core Mandate**: All work must remain **strictly local**. Do **not** push to remote Git repositories under any circumstances unless explicitly instructed by the user.

---

## 1. Project Overview & Technology Stack

D'furn Modular Systems ERP is an enterprise management platform built for custom modular furniture manufacturing and B2B/B2C client lifecycles.

- **Framework**: Next.js 16 (App Router)
- **UI Runtime**: React 19, Tailwind CSS, Custom scoped CSS modules
- **Database & ORM**: PostgreSQL (Supabase instance), Prisma ORM
- **Authentication**: JWT-based session cookies with RBAC, secure password hashing
- **Key Modules**:
  - `Clients`: Lead and client CRM, activity tracking, company aggregates, missing details detection
  - `Enquiries`: Lead intake, 4-step wizard, stage pipelines, quotation routing
  - `Quotations`: Multi-versioning (v1, v2...), margin calculations, Indian numbering, formal PDFs
  - `Products`: Category hierarchy tree, CBM volumetric math, master catalog
  - `HRM`: Attendance, employee directory, payroll structures

---

## 2. Inviolable Owner Design Mandates

The following rules are hard constraints across all code, tests, documentation, and agent responses:

1. **Active State Color**: Active, selected, or current highlights must be strictly Black (`#000000`). Never orange or blue for active selections.
2. **Dimension Formatting**: All physical dimensions must strictly follow `L 1400 × B 700 × H 750 mm` notation. Always use `B` for Breadth, never `W` for Width.
3. **Indian Numbering & Currency**: Commercial values must use Indian currency format (`₹` symbol, Lakhs and Crores numbering).
4. **Local-Only Workspace**: Keep all modifications strictly on the local machine. Never execute `git push`.

---

## 3. Current Module State & Implementation Summary

### A. Clients Module
- **Canvas Architecture**: Fully conforms to the approved October 21 canvas design.
- **Top KPI Cards**: Total Clients, Active Customers, Open Prospects, Going Quiet alerts (>90 days inactive), and Missing Details counter.
- **Filter Tabs**: `All`, `Customers`, `Prospects`, `No Activity Yet`, plus dedicated orange pill toggle for `Details Missing`.
- **List Hover Effect**: Polished hybrid design combining Options 1, 3, and 4:
  - Inset island geometry: `margin: 2px 8px; padding: 12px 12px; border-radius: 8px;` perfectly aligning with `.eq-head` padding (`20px` total offset).
  - Soft seamless warm parchment background wash (`#F7F5F0`) eliminating 3-sided border clash.
  - 3px solid black left indicator strip (`box-shadow: inset 3px 0 0 #000000`) matching brand mandate.
  - Micro-elevation shadow (`0 1px 4px rgba(0, 0, 0, 0.04)`).
  - Right chevron (`›`) glides 3px right and turns black.
- **Zero Floating Box**: Eliminated loading flicker in `ClientDetailModal.tsx` and `ClientsClient.tsx`. Modal scaffolding renders in 0ms while activity streams asynchronously.
- **Performance Optimizations**:
  - Composite indexes added to `JobOrder`, `Quotation`, and `Enquiry` in PostgreSQL.
  - Replaced in-memory loops with native PostgreSQL `SUM()` + `GROUP BY` in `/api/clients/:id/activity`.
  - Added 30s TTL in-memory micro-cache with atomic invalidation at `/api/clients/overview`, dropping response time from ~1,550ms to ~34ms.
  - Code-split 5 heavy modals via `next/dynamic({ ssr: false })`.
  - Extracted memoized row component `ClientTableRow.tsx` with `prefetchClientActivity` on `onMouseEnter`.
  - Non-blocking search typing using `React.useDeferredValue`.

### B. Enquiries Module
- **Default Stage**: Defaults to the `New` bucket.
- **Intake Flow**: 4-step wizard modal (`QuickEnquiryWizardModal.tsx`) with real-time validation.
- **Deep Linking**: Supports `?newClient=` and `?highlight=` parameters when cross-navigating from Clients or Quotations.

### C. Quotations Module
- **Multi-Version Tracking**: Quotations support sequential versions (v1, v2...) with changelog tracking.
- **Calculation Engine**: Strict Indian words conversion (Lakhs & Crores) and tax breakdowns.
- **Waiting Enquiries**: Quick quotation builder for ready enquiries.

### D. Products & Hierarchy
- Interactive visual tree canvas (`HierarchyVisualCanvas.tsx`) for categories, subcategories, and items.
- CBM volumetric calculation engine (`(L × B × H) / 1,000,000,000`).

---

## 4. Test Verification & Code Health

All 25 tests are passing cleanly:
```bash
# Run the complete test suite
node --test tests/tri-module-compliance.test.js tests/tri-module-e2e.test.js tests/heisenbyte-clients.test.js tests/cross-module-integrity.test.js

# TypeScript validation
npx tsc --noEmit
```

Results breakdown:
- `tri-module-compliance.test.js`: 5/5 passing (canvas architecture, currency words, default bucket, 0ms scaffolding).
- `tri-module-e2e.test.js`: 4/4 passing (Clients, client activity, enquiries, quotations live API routes).
- `heisenbyte-clients.test.js`: 9/9 passing (Auth, CRUD, validation, 409 phone uniqueness, deletion guards).
- `cross-module-integrity.test.js`: 7/7 passing (Referential linkage, stage progression, commercial math, products hierarchy).
- `tsc`: 0 errors.

---

## 5. Active Development Environment

- **Local Server**: Next.js development server running on `http://localhost:3000`.
- **Database**: PostgreSQL (Prisma schema synchronized with `npx prisma db push`).
- **Current Git Branch**: `master` (all uncommitted changes are strictly local).
