# D'furn Lead Scout Agent (Scout-1) - Standard Operating Workflow (SOP)
## Architecture: Raw Extraction -> Semantic Analysis -> AI Cognitive Deep Optimization

This document specifies the standard execution workflow for **Scout-1**. The pipeline operates in two coordinated stages:
1. **Initial Raw Scouting & Ingestion:** Automated candidate discovery, multi-page crawling, MCA21/Zauba extraction, and PostgreSQL persistence.
2. **AI Cognitive Deep Optimization Protocol:** Live web lookups, LinkedIn/social inspection, missing contact recovery, explicit data provenance tracking, and database commits.

---

## 1. Mission Parameters & Pre-Flight

Every lead generation mission is initiated with:
* `area`: Target corridor or commercial zone (e.g. `Sindhu Bhavan Road`, `Bodakdev`, `Prahlad Nagar`, `Sanand GIDC`).
* `category`: Target industry sector (e.g. `IT_TECH`, `CORPORATE_OFFICE`, `INDUSTRIAL_FACTORY`, `COWORKING`).
* `targetLimit`: Configurable batch size from 10 to 300 leads (Presets: 10, 25, 50, 100, 200, 250 deep sweeps).
* `searchQuery`: Natural, high-yield search terms derived from clean `searchKeyword` configuration (e.g. "IT companies software development Sindhu Bhavan Road Ahmedabad"). Strictly zero UI tags like `(Priority)` or `(B2B)`.

---

## 2. Global Deduplication Memory (Dual-Table Gate)

Before performing web requests for any candidate company, the engine consults PostgreSQL in O(1) memory:

```mermaid
flowchart TD
    C["Candidate Company Discovered"] --> N["Normalize Fuzzy Name<br/>(Lowercase, strip Pvt Ltd, LLP, spaces)"]
    N --> Q1{"In lead_engine_items<br/>(Accepted Leads)?"}
    Q1 -- "Yes" --> S1["SKIP IMMEDIATELY (0 calls wasted)"]
    Q1 -- "No" --> Q2{"In rejected_leads<br/>(Rejected Memory)?"}
    Q2 -- "Yes" --> S2["SKIP IMMEDIATELY (0 calls wasted)"]
    Q2 -- "No" --> P["Proceed to Multi-Touch Ingestion"]
```

* **Accepted Table (`lead_engine_items`):** All previously approved, qualified leads.
* **Rejected Table (`rejected_leads`):** All previously screened businesses that failed commercial qualification (residential decorators, retail shops, clinics, closed firms) along with their rejection reason.

---

## 3. The 3-Phase Discovery & Screening Pipeline

```mermaid
flowchart TD
    subgraph Phase1 ["PHASE 1: Raw Candidate Extraction"]
        A1["Google Maps Harvester<br/>(Clean query, responsive DOM & network feed)"]
        A2["Website Multi-Page Harvest<br/>(/, /about, /team, /contact, /projects)"]
        A3["MCA / ROC Search<br/>(CIN, Capital, Directors with DINs)"]
        A4["LinkedIn & Social Channels<br/>(Instagram @handle, Facebook, YouTube, LinkedIn)"]
    end

    subgraph Phase2 ["PHASE 2: Multi-Touch Screening & Filtering"]
        B1["Contextual Phone & Email Analysis"]
        B2["Negative Commercial Filter<br/>(Discard residential decorators, retail shops)"]
        B3["Quality Scoring & Tiering (A+, A, B)"]
    end

    subgraph Phase3 ["PHASE 3: Organization & Ingestion"]
        C1{"Commercial Gate"}
        C1 -- "REJECT" --> D1["Insert into rejected_leads<br/>Memorize exclusion"]
        C1 -- "QUALIFY" --> D2["Insert into lead_engine_items<br/>Status: NEW · aiStatus: PENDING"]
    end

    Phase1 --> Phase2
    Phase2 --> Phase3
```

### Phase 1: Raw Candidate Extraction
For every candidate company not already in exclusion memory:
1. **Google Maps Card:** Address, phone number, website URL, place rating, business category.
2. **Official Website Multi-Page Crawl:** Traverses `/`, `/about`, `/contact`, `/portfolio`, `/projects`, `/team`.
3. **Multi-Channel Social Extraction:** Extracts verified profile links and handles:
   * Instagram (`@handle`)
   * Facebook page URL
   * YouTube channel URL
   * LinkedIn company profile URL
4. **MCA21 / ROC Corporate Registry:** CIN, incorporation date, paid-up capital, registered directors with 8-digit DINs.

### Phase 2: Negative Commercial Screening
* Disqualifies residential interior designers (2BHK, 3BHK, modular kitchens, villas).
* Disqualifies consumer retail shops, cafes, salons, and clinics.
* Disqualifies companies with no verifiable contact number or operational website.

### Phase 3: Initial Ingestion
Qualified leads are inserted into `lead_engine_items` with `aiStatus = 'PENDING'`.

---

## 4. AI Cognitive Deep Optimization Protocol

After discovery, the Antigravity AI Agent executes deep cognitive optimization:

```mermaid
flowchart TD
    E1["Run export-pending-for-ai.ts<br/>Generates pending-leads-dossier.json with missingFields"]
    E2["AI Agent Deep Research<br/>Inspects LinkedIn presence, Instagram bio, posts, case studies"]
    E3["Missing Data Recovery<br/>Finds local Indian mobile +91, missing emails, key directors"]
    E4["Strictly Zero Fake Fallbacks<br/>Empty [] if no projects · Null if scale unverified"]
    E5["Data Provenance Recording<br/>Field-by-field source logging in dataSources"]
    E6["Run commit-ai-optimization.ts<br/>Updates PostgreSQL: aiStatus = OPTIMIZED"]

    E1 --> E2
    E2 --> E3
    E3 --> E4
    E4 --> E5
    E5 --> E6
```

### Steps in the Protocol:
1. **Export Missing Data Manifest:**
   Run `npx tsx scripts/lead-engine/export-pending-for-ai.ts`.
   Produces `scripts/lead-engine/pending-leads-dossier.json` with explicit `missingFields` for each lead (e.g. `local_indian_phone`, `email`, `decision_maker_contact_person`, `notable_projects`, `employee_count`).
2. **Cognitive Research:**
   The AI agent conducts live web searches on the company:
   * Analyzes LinkedIn employee ranges and recent company updates.
   * Analyzes Instagram bio and social media activity.
   * Extracts authentic commercial case studies and client projects.
3. **Missing Data Recovery:**
   * If primary phone is missing or international (+1...), recovers local Indian mobile numbers (+91) or boardlines (079...) from `/contact` pages or directories.
   * Discovers missing corporate emails (`info@`, `sales@`, `careers@`).
   * Discovers key executive decision makers (founders, managing directors).
4. **Strictly Zero Hardcoded Fallbacks:**
   * If no commercial projects are found, leave `notableProjects` empty (`[]`). Never inject fake boilerplate like "Corporate administrative workspace floor".
   * If employee count or physical scale cannot be verified, leave `employeeCount` and `scaleSummary` as `null`.
5. **Data Provenance & Source Tracking:**
   Every field records its exact source in `dataSources` (e.g. LinkedIn, Official Website Contact Page, Case Studies, MCA21 Registry).
6. **Commit to Database:**
   Save researched results to `scripts/lead-engine/ai-optimized-results.json` and execute:
   `npx tsx scripts/lead-engine/commit-ai-optimization.ts`.
   PostgreSQL updates all fields and marks `aiStatus: 'OPTIMIZED'`.
