# Scraping Cadence, Anti-Saturation Engine & Sub-Channel Qualification Playbooks

**Company**: Dfurn Modular Systems Pvt. Ltd. (https://dfurn.in)  
**Scope**: Solving scraping saturation (tile hopping & event triggers), sizing batch volumes to sales capacity, and designing distinct qualification workflows per sub-channel.  
**Design Mandate Compliance**: Next.js 16 / React 19 Alignment · Dual-Axis Funnel (`stage` and `outcome`) · Tri-State Statuses  

---

## PART 1: THE SCRAPING CADENCE & ANTI-SATURATION ENGINE

### 1. The Core Problem: Why Fixed Automated Scripts Fail
If an automated script runs the static query `"architects in Ahmedabad"` every day, it returns the exact same 40 to 60 studios every time. Within 3 days:
- The database fills with redundant duplicate records.
- Google detects repetitive robotic query patterns from your IP and deploys CAPTCHAs or temporary blocks.
- Your sales team burns out calling the same people repeatedly.

To build a sustainable engine that runs for 12+ months without burning out, D'furn must implement **Micro-Grid Tile Hopping** and **Event-Driven Triggers**.

---

### 2. Solution A: Micro-Grid Tile Hopping (Rotating Geography)
Ahmedabad and the Gujarat corporate corridor must be divided into **12 geographic micro-clusters**. The scraper queries **only one cluster per week**, creating a natural 90-day rotation:

```
12-WEEK GEOGRAPHIC ROTATION SCHEDULE (Micro-Tile Hopping)

WEEK   MICRO-CLUSTER LOCATION                TARGET AUDIENCE & PRODUCTS
──────────────────────────────────────────────────────────────────────────────────────────
W1     Bodakdev & Sandesh Press Road         Corporate design studios · High-end cabin desks
W2     SG Highway & Prahlad Nagar            Tech workplace architects · 4-seater linear clusters
W3     Sindhu Bhavan Road & Ambli            Luxury commercial studios · Acoustic partitions
W4     Science City & Sola / Gota            Healthcare & corporate fit-outs · Consultation desks
W5     GIFT City IFSC & Gandhinagar          Fintech & multinational towers · 100+ seat setups
W6     Sanand GIDC Industrial Belt           Automotive & heavy manufacturing · Steel lockers
W7     Changodar & Moraiya Industrial Belt   Pharma & engineering plants · Mobile compactors
W8     Vatva & Narol Industrial Corridor     Textile & chemical HQs · Heavy storage racks
W9     Vadodara (Alkapuri & Old Padra Rd)    Central Gujarat commercial studios · Workstations
W10    Vadodara (GIDC Makarpura & Waghodia)  Heavy engineering plants · Supervisor desks
W11    Surat (Vesu & Dumas Road)             Commercial corporate towers · Modern modular desking
W12    Surat (Ring Road & Diamond Bourse)    Jewelry & textile corporate HQs · Security storage
──────────────────────────────────────────────────────────────────────────────────────────
*After Week 12: The cycle restarts at Week 1 with refreshed listings, newly opened studios, and updated review counts.*
```

---

### 3. Solution B: Event-Driven Dynamic Scraping (New Leads That Did Not Exist Yesterday)
Instead of re-scraping static directories, D'furn monitors **dynamic public databases** triggered by real-world events:

```
DYNAMIC TRIGGER-BASED SCRAPING ENGINE

TRIGGER EVENT                     FREQUENCY    SOURCE                    WHAT IT SIGNALS
──────────────────────────────────────────────────────────────────────────────────────────
Newly Issued Occupancy            Monthly      GujRERA Public Portal     Corporate tenants moving
Certificates (OC)                 (1st of mo)  (gujrera.gujarat.gov.in)  in within 30-60 days.

New Company Incorporations        Weekly       MCA / Zauba Corp          New office space leased;
(Paid-Up Capital > ₹25 Lakhs)     (Mondays)    (zaubacorp.com)           immediate furniture need.

Commercial Furniture Tenders      Daily        GeM Portal (gem.gov.in)   Active public purchase
Floating in Gujarat               (9:00 AM)    & nProcure (nprocure.com) orders with 14-day bids.

Bulk Corporate Hiring Alerts      Bi-weekly    Naukri / LinkedIn Jobs    Company expanding team;
(50+ Tech/BPO Roles Posted)                    Public Postings           needs 50+ workstations.
──────────────────────────────────────────────────────────────────────────────────────────
```

---

### 4. Sizing Batch Volumes Dynamically to Demand & Sales Capacity

> [!NOTE]
> **Elastic Baseline (Unconfirmed):** Indicative planning expects roughly **200-300 scraped leads per month**, and this volume is **unconfirmed**. Treat every batch target, cadence, and compute estimate **dynamically** so scraping can run either **higher or lower** depending on actual sales demand.

Never scrape more leads than your sales engineers can physically qualify and follow up. Over-scraping creates an unmonitored graveyard of decaying leads:

```
INDICATIVE ELASTIC CAPACITY BENCHMARK (SCALES DYNAMICALLY UP OR DOWN)

SALES CAPACITY BENCHMARK:
• 1 Senior Technical Sales Rep can handle: 15 high-touch phone calls + WhatsApp reviews per day.
• That equals: ~75 high-touch contacts per week per rep.
• Capacity scales proportionally with active reps and current pipeline backlog.

INDICATIVE BASELINE (UNCONFIRMED · MORE OR LESS DEPENDING ON DEMAND):
├── Typical Batch Target: 10 to 300 leads per run (never hardcoded)
├── Indicative Monthly Intake: ~200 to 300 leads/month (unconfirmed, treat dynamically)
└── Result: Trigger runs dynamically so 100% of scraped accounts receive timely follow-up.
```

---

### 5. Deduplication & The 90-Day Cooldown Engine (`originKey` TTL)

To prevent lead pollution inside Dfurn ERP (`optimistic-carson`):
1. **Unique Fingerprinting**: Every scraped account generates an `originKey`:  
   `originKey = lower("scrape:" + source_platform + ":" + place_id_or_gstin)`
2. **The 90-Day Cooldown Gate**:
   - If a place ID was ingested within the past 90 days, the scraper skips it completely.
   - If an account exists and is currently in `stage: "Qualified"` or `stage: "Quoted"`, the system locks it from being overwritten.
   - If an account was marked `outcome: "Lost"` more than 90 days ago, it re-enters as a **Re-engagement Opportunity** with `stage: "New"`.

---

## PART 2: SUB-CHANNEL-SPECIFIC QUALIFICATION PROCESSES

Treating an inbound AutoCAD upload, an IndiaMART shared lead, a cold scraped architect, and a GeM government tender the same way causes massive lead leakage. 

Every sub-channel requires a **distinct qualification workflow**:

```
SUB-CHANNEL QUALIFICATION ROUTING MATRIX

INBOUND WEB BOQ UPLOADER   ──► Technical Takeoff & 24h BOQ Delivery (Zero Friction)
INDIAMART BUY LEADS        ──► 90-Second Speed-to-Lead WhatsApp Bot (Shared Competition)
SCRAPED COLD ARCHITECTS    ──► Physical-First Sample Box Dispatch (Bypasses DND)
GOVERNMENT / GEM TENDERS   ──► Regulatory Compliance & EMD Feasibility Gate
META VISUAL SOCIAL LEADS   ──► 2-Step OTP & Floor Plate Filtration (Eliminating Noise)
```

---

### WORKFLOW 1: Inbound High-Intent Web BOQ Upload (`WEB_BOQ_UPLOAD`)
*Mindset*: The customer already has architectural drawings and is actively comparing manufacturers. Every hour of delay hurts closing rates.

```
INBOUND BOQ QUALIFICATION WORKFLOW

Web Form (.dwg/.pdf uploaded) 
         │
         ▼
[Step 1: Automated Receipt (< 90 Seconds)]
└── WhatsApp message to buyer: "Drawing received. Senior estimator assigned."

[Step 2: Technical Drawing Takeoff (< 4 Hours)]
└── Estimator opens .dwg in AutoCAD:
    • Validates workstation count, desk dimensions (L B H mm), and layout geometry.
    • Checks understructure specs (mild steel gauge, powder coat finish).

[Step 3: Component BOQ Generation (< 24 Hours)]
└── Generates official Quotation (DFURN-QUO-XXXXX.pdf) in Dfurn ERP.
    • Enquiry advances to stage: "Quoted".

[Step 4: Discovery & Review Call (Day 1)]
└── Senior Sales Engineer calls to present BOQ, verify site handover date,
    and schedule a physical mockup inspection.
```

---

### WORKFLOW 2: Marketplace Buy Leads (`INDIAMART_BUY_LEAD`)
*Mindset*: IndiaMART distributes Buy Leads to 3 to 5 competing manufacturers simultaneously. The first vendor to establish contact wins 70% of negotiations.

```
INDIAMART SPEED QUALIFICATION WORKFLOW

IndiaMART Webhook Ingestion 
         │
         ▼
[Step 1: The 90-Second WhatsApp Sprint (< 90 Seconds)]
└── Automated WhatsApp template delivered:
    "Hi [Name], thank you for your modular workstation inquiry on IndiaMART. 
     D'furn operates a 48,000 sq. ft. plant in Kheda. Here is our 2026 pricing sheet.
     How many seats does your floor plate require?
     [ 10-25 Seats ]  [ 25-50 Seats ]  [ 50-100+ Seats ]"

[Step 2: Interactive Triage (< 5 Minutes)]
└── Buyer taps seat count pill on WhatsApp:
    • If < 10 seats: Auto-replied with standard retail PDF; marked stage: "New", outcome: "Lost".
    • If >= 25 seats: Triggers immediate high-priority alarm on sales rep mobile.

[Step 3: Live Sales Rep Phone Call (< 15 Minutes)]
└── Rep calls while the buyer is still at their desk comparing IndiaMART vendors.
```

---

### WORKFLOW 3: Scraped Cold Architects (`OUTBOUND` / Google Maps Scraped)
*Mindset*: Zero brand awareness. Cold calls asking *"Do you need furniture?"* get rejected. High-end design specifiers respond to tangible material quality.

```
SCRAPED SPECIFIER QUALIFICATION WORKFLOW

Google Maps Scraped Studio Record (Bodakdev / SG Highway)
         │
         ▼
[Step 1: AI Portfolio Audit (< 5 Minutes)]
└── Headless browser inspects studio portfolio:
    • Discards residential-only 1BHK decorators.
    • Confirms commercial office / institutional project experience.
    • Discovers Principal Architect's name.

[Step 2: Physical Sample Activation (Day 1)]
└── Speed-post luxury 4-page Material Finish Card (₹30) to the physical studio address:
    • Addressed to: "Ar. [Principal Name]".
    • Contains real Merino laminate chip + matte black steel extrusion + QR code.

[Step 3: QR Code Engagement (Day 3-5)]
└── Architect scans QR code to download AutoCAD workstation blocks:
    • System marks Enquiry as stage: "Qualified" (Score: 85 pts).
    • Alerts Architectural Key Accounts Manager.

[Step 4: Studio Courtesy Call (Day 6)]
└── Rep calls studio landline: "Confirming our 2026 finish palette reached Ar. [Name]'s desk.
    Do you have an active commercial layout requiring 24h BOQ estimation?"
```

---

### WORKFLOW 4: Government & Institutional Tenders (`GEM_CUSTOM_BID` / `NPROCURE`)
*Mindset*: Strict regulatory eligibility. Submitting a bid without meeting compliance causes technical rejection and forfeits Earnest Money Deposits (EMD).

```
TENDER COMPLIANCE QUALIFICATION GATE

Tender Alert Ingestion (GeM / nProcure)
         │
         ▼
[Gate 1: Minimum Financial Turnover]
└── Does Dfurn meet the 3-year average annual turnover requirement?
    • If No ──► Disqualified immediately.

[Gate 2: Technical Certification Audit]
└── Does tender mandate BIFMA X5.5, GreenPro, ISO 9001, or ISO 14001?
    • Verify Dfurn active certificates match the tender clause.

[Gate 3: Make in India Local Content Preference]
└── Does Dfurn qualify as Class-1 Local Supplier (> 50% local manufacturing value)?
    • Kheda factory 100% in-house steel and board fabrication confirms Class-1.

[Gate 4: Delivery & Liquidated Damages Feasibility]
└── Can Kheda plant manufacture and deliver 500+ desks within the stipulated days?
    • If Approved ──► Formally approved by Tender Committee; bid prepared.
```

---

### WORKFLOW 5: Meta Visual Social Leads (`META_LEAD_FORMS`)
*Mindset*: Meta leads are visually inspired but often impulsive. Up to 40% enter incorrect phone numbers or mistake contract manufacturing for retail home decor.

```
META AD FILTERING WORKFLOW

Meta Lead Form Ingestion 
         │
         ▼
[Step 1: Contact Hygiene & WhatsApp Ping (< 2 Minutes)]
└── Automated system checks if phone number is an active WhatsApp account:
    • If invalid / fake number ──► validationStatus: "INVALID_PHONE", outcome: "Lost".
    • If valid ──► Sends 2026 Workspace Lookbook via WhatsApp.

[Step 2: Micro-Qualification Question on WhatsApp]
└── Chatbot asks: "To send our factory pricing: Is this for a commercial workspace,
    school, hotel, or residence?"
    • If "Residence / Single Desk" ──► Routed to retail dealer catalog.
    • If "Commercial / 20+ Workstations" ──► Upgraded to MQL; assigned to sales rep.

[Step 3: Discovery Call (< 2 Hours)]
└── Standard 5-touch sales script execution.
```

---

## PART 3: COMPARATIVE QUALIFICATION SUMMARY MATRIX

| Parameter | Inbound Web BOQ | IndiaMART Marketplace | Scraped Cold Architect | GeM / State Tender | Meta Visual Ads |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Buyer State** | Active RFQ in hand | Price shopping with 4 vendors | Unaware / Passive | Formal government mandate | Casually browsing Instagram |
| **Response SLA** | < 15 Mins call · 24h Quote | **< 90 Seconds WhatsApp** | 5-day structured cadence | 48 hours compliance audit | < 15 Mins |
| **Initial Touch** | WhatsApp acknowledgement | Automated catalog reply | **Physical Material Card** | Eligibility audit | WhatsApp Lookbook |
| **Primary Gate** | CAD layout verification | Minimum seat threshold (≥25) | Commercial project fit | Turnover & BIFMA certs | Commercial vs Retail filter |
| **Key Closer** | Component BOQ accuracy | First to call + competitive slab | Kheda factory walkthrough | L1 price + Make in India | Speed of consultation |
| **ERP Stage Start** | `New` (Fast-tracks to `Quoted`) | `New` (Heavy triage) | `New` (Isolated Outbound queue) | `New` (Tender Desk) | `New` (MQL Filter) |

---

*This specification establishes the exact cadences, rotation calendars, and sub-channel workflows to prevent scraping burnout and ensure high conversion across every lead origin.*
