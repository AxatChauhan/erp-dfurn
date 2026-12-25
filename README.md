# D'furn Modular Systems

Monorepo powering the three active platforms of **D'furn Modular Systems**:

1. **D'furn ERP** · Sales pipelines, Leads (`LeadEngine`), Clients, Enquiries, multi-version Quotations, Product Hierarchy, HRM & Attendance, RBAC, and the D2C Admin Portal (`/d2c`).
2. **d'furn Android App** (`dfurn-telephony-android/`, package `com.dfurn.app` v3.0.2) · Standalone mobile field CRM and call-activity client distributed via `/download-app`.
3. **D'furn D2C Storefront** (`/showcase`) · Public architectural furniture showroom with curated collections, 2-per-category interactive sets (`/showcase/sets`), real-time catalog variant switching, modular finish configurator PDPs (`/showcase/products`), Razorpay checkout, and customer account portal.

Production URL: [https://optimistic-carson-one.vercel.app](https://optimistic-carson-one.vercel.app)

---

## 1. D'furn ERP (`src/app/(dashboard)`)

- **Leads Pipeline (`/lead-engine`, `/leads`)** · Filtered lead workspace with follow-up queues, WhatsApp & call outreach logging, manager notes, site visit records, and conversion into Enquiries (with forward-only stage progression and RBAC isolation).
- **Clients (`/clients`)** · B2B, B2B2C, and B2C directory (`DF/C/...` numbering), structured Indian/international addresses, GSTIN/PAN parsing, shared phone numbers permitted on manual entry, and CSV import.
- **Enquiries (`/enquiries`, mobile `/app/enquiries`)** · Dual-axis funnel (`stage` + `outcome`), scoped catalog line items (`ProductCatalogPickerModal`) with `L × B × H mm` dimensions, and 1-click conversion into draft Quotations.
- **Quotations (`/quotations`, mobile `/app/quotations`)** · Financial-year numbering (`DF/Q/2026-27/...`), immutable version history (`v0`, `v1`, ...), exact pricing order (`Gross -> Overall Discount -> Discounted + Additional Charges + 18% GST -> Grand Total`), Super Admin verification, and print/PDF output.
- **Products & Hierarchy (`/products`)** · Factory catalog hierarchy, master products, finishes/swatches, CBM & millimeter (`L × B × H mm`) specifications.
- **HRM & Attendance (`/hrm`)** · Employee directory, department assignments, daily floor check-in board, and monthly muster roll register.
- **Users & RBAC (`/users`)** · `SUPER_ADMIN` user management, role defaults (`SUPER_ADMIN`, `SALES`, `LEAD_ANALYST`, `MANAGER`, `INVENTORY`, `FINANCE`), and granular per-user permission overrides.
- **D2C Admin Portal (`/d2c`)** · End-to-end storefront operations covering Catalogues, Category Specs, Products & Maker-Checker Price Readiness, Curated Sets, FIFO Inventory, Orders & Refunds, Coupons, Promotions, Delivery/Logistics, Support Tickets, CMS, and Analytics.

---

## 2. d'furn Android App (`dfurn-telephony-android/`)

- Native Kotlin Android client (`com.dfurn.app`, `versionName "3.0.2"`, distributed at `/download-app` via `/api/mobile/download`).
- Authenticates directly with ERP credentials (`POST /api/auth/login`) and communicates over HTTPS with signed ERP session tokens and offline Room sync (`MutationSyncWorker`).
- Supports assigned lead queues, call state & duration logging, native call recording upload + AI transcription, duty toggle & GPS location telemetry, WhatsApp greeting dispatch, product catalog selection, site visit capture, and lead-to-enquiry conversion.
- See [dfurn-telephony-android/README.md](dfurn-telephony-android/README.md) for Android build and signing details.

---

## 3. D'furn D2C Storefront (`/showcase`)

- **Flagship Showroom (`/showcase`)** · Architectural scroll experience across `Living`, `Bedroom`, `Outdoor`, `Work from Home`, and `Foyers`.
- **Curated Sets (`/showcase/sets` & `/showcase/sets/[slug]`)** · 2 sets per category (10 total) with hover-only furniture highlight + empty-room lift plate, 5% curated bundle savings, interactive piece pins (`StageCraftOverlay`), and live per-piece catalog variant switching (`LiveSetStage`).
- **Products & Configurator (`/showcase/products`)** · Interactive swatches, modular configuration, `L × B × H mm` specs, fabric library drawer, and PDP craft overlays.
- **Cart, Checkout & Account (`/showcase/cart`, `/showcase/checkout`, `/showcase/account`)** · Mixed product + curated-set quote bag, pincode delivery checks, Razorpay payment & webhook verification (`/api/webhooks/razorpay`), OTP customer login, and downloadable receipts.

---

## Authentication & Security Model

- Passwords are stored in PostgreSQL as salted `pbkdf2:` hashes (`src/lib/auth.ts`) and verified server-side. Never commit or document real user passwords in Git.
- Authenticated sessions use HMAC-SHA256 signed `auth_token` cookies verified cryptographically (`src/lib/session.ts`, `src/middleware.ts`), paired with database-resolved RBAC (`src/lib/rbac/`).
- Production builds enforce strictly database-backed accounts (`NODE_ENV === 'production'` disables any fallback login shortcuts). Create, reset, or rotate staff credentials inside `/users` as a `SUPER_ADMIN` or update the `User` table in PostgreSQL.
- Local development only: `next dev` exposes dev quick-fill helpers on `/login` for local testing.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack, Cache Components)
- **Frontend**: React 19, TypeScript 5, Tailwind CSS v4, Lucide React
- **Database**: PostgreSQL (Supabase) + Prisma ORM 5.20
- **Mobile App**: Kotlin, ViewBinding, Room, WorkManager, Firebase Cloud Messaging
- **Payments & Storage**: Razorpay, Supabase Storage

---

## Local Development Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/AxatChauhan/erp-dfurn.git
   cd erp-dfurn
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure `.env` in the repository root with your local secrets (never commit `.env`):
   ```env
   DATABASE_URL="postgresql://user:password@host:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://user:password@host:5432/postgres"
   SESSION_SECRET="replace-with-strong-random-secret"
   SUPABASE_SERVICE_ROLE_KEY="..."
   RAZORPAY_KEY_ID="..."
   RAZORPAY_KEY_SECRET="..."
   RAZORPAY_WEBHOOK_SECRET="..."
   ```

4. Validate Prisma schema and start the dev server:
   ```bash
   npx prisma generate
   npm run verify
   npm run dev
   ```

5. Run tests:
   ```bash
   npm test
   npm run test:sync
   ```

---

## License

Proprietary · Built for D'furn Modular Systems.
