# Phase 6: Tools, Automation, and ERP System Integration

**Company**: Dfurn Modular Systems Pvt. Ltd. (https://dfurn.in)  
**Engineering Environment**: Dfurn ERP (`optimistic-carson`, Next.js 16, React 19, Prisma, PostgreSQL on Supabase)  
**Integration Scope**: System Architecture & Ingestion Design ONLY. (Strictly no application code modifications).  

---

## 1. Practical, Budget-Conscious Tool Stack

To maximize early ROI, we avoid expensive enterprise subscriptions (e.g., Salesforce, HubSpot Enterprise) in favor of a lean, high-reliability stack costing under ₹7,000 to ₹12,000 per month total:

```
PRACTICAL LEAD GENERATION & CRM TECH STACK

┌────────────────────────────────────────────────────────────────────────┐
│ 1. TRAFFIC ATTRIBUTION & CAPTURE LAYER                                │
│ • Google Tag Manager (GTM-56QQVV87) [Free]                             │
│ • Google Analytics 4 (G-MNSQWJ6CRN) [Free]                             │
│ • Meta Pixel / Conversions API [Free]                                  │
│ • UTM Parameter & Click ID (gclid/fbclid) Capture [Built-in]           │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 2. INTAKE & AUTOMATION ENGINE                                         │
│ • Inbound Webhook Ingest Endpoint (Next.js Route Handler) [Free/Hosted]│
│ • Make.com / Zapier Core (Webhook router: IndiaMART & Meta Lead Forms) │
│   [Free tier to ₹1,500/month]                                          │
│ • Cloud Telephony / Call Tracker: Exotel or Knowlarity                 │
│   [₹2,500 to ₹4,000/month for IVR, call recording, virtual number]     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 3. CONVERSATION & SPEED-TO-LEAD AUTOMATION                             │
│ • WhatsApp Business API (Wati, Interakt, or Aisensy)                   │
│   [₹2,500 to ₹4,500/month + Meta template charges]                     │
│ • Automated 90-second PDF Lookbook & Catalog delivery                  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ 4. CORE REPOSITORY & OPERATIONAL CRM                                   │
│ • Dfurn Modular Systems ERP (Custom Next.js 16 / Prisma App)           │
│ • Modules: Clients, Enquiries, Quotations, Job Orders                  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Ingestion Architecture: How Leads Feed the Existing Dfurn ERP

The workspace codebase contains a fully modeled `Enquiry` schema in `prisma/schema.prisma` that already features foundational fields designed for multi-channel attribution and idempotency.

### Current Prisma `Enquiry` Data Schema Highlights
```prisma
model Enquiry {
  id               String        @id @default(uuid())
  enquiryNumber    String        @unique // e.g. DF_ENQ_000001
  clientId         String
  client           Client        @relation(fields: [clientId], references: [id])
  
  status           String        @default("NEW")
  stage            String        @default("New") // Monotonic: New -> Qualified -> Quoted -> Converted
  outcome          String        @default("Open") // Open vs Lost
  lostReason       String?
  lostNote         String?
  
  salespersonId    String?       // Assigned field rep
  salespersonName  String?
  
  expectedTimeline String?       // 'Urgent (<2 weeks)', '1 Month', '2-3 Months', 'Flexible'
  estimatedBudget  Float?
  propertyType     String?       // 'Commercial Office', 'Institutional', 'Hospitality', 'Residential'
  
  brief            String?       @db.Text
  opportunityValue Float?
  
  origin           Json?         // { channel, externalId, receivedAt, payload }
  originKey        String?       @unique // lower(channel:externalId) for idempotent intake
  
  sourceCategory   String?       // 'DIRECT', 'REFERRAL', 'ARCHITECT', 'WEBSITE', 'INDIAMART', 'GOOGLE_ADS'
  sourceName       String?
  attachments      Json?
  
  items            EnquiryItem[]
  communicationLogs CommunicationLog[]
  quotations       Quotation[]
  jobOrders        JobOrder[]
  
  createdAt        DateTime      @default(now())
}
```

---

## 3. Proposed Lead Intake Specification (Non-Destructive)

To feed the existing ERP seamlessly without manual data entry, we propose a lightweight serverless intake pipeline using Next.js Route Handlers.

### A. Dedicated Intake Endpoint: `POST /api/leads/webhook`

```
INGESTION PIPELINE LOGIC

  Inbound Request (Web Form / IndiaMART / Meta / WhatsApp)
                           │
                           ▼
              ┌───────────────────────────┐
              │ 1. Validate Secret Token  │
              └────────────┬──────────────┘
                           │
                           ▼
              ┌───────────────────────────┐
              │ 2. Extract originKey      │
              │    lower(channel:extId)   │
              └────────────┬──────────────┘
                           │
                           ▼
              ┌───────────────────────────┐
              │ 3. Check Idempotency Guard│
              │    (originKey exists?)    │
              └────────────┬──────────────┘
                    ┌──────┴──────┐
              Yes   │             │  No
                    ▼             ▼
       ┌──────────────────┐  ┌────────────────────────────────────┐
       │ 200 OK (Ignore   │  │ 4. Client Resolution: Match or     │
       │ Duplicate Ingest)│  │    Create Client via Phone/Email   │
       └──────────────────┘  └─────────────────┬──────────────────┘
                                               │
                                               ▼
                             ┌────────────────────────────────────┐
                             │ 5. Create Enquiry Record           │
                             │    (stage: "New", outcome: "Open") │
                             └─────────────────┬──────────────────┘
                                               │
                                               ▼
                             ┌────────────────────────────────────┐
                             │ 6. Auto-Assign Salesperson & Fire  │
                             │    WhatsApp/Email Notifications    │
                             └────────────────────────────────────┘
```

---

### B. Payload Normalization Across Sources

#### 1. Website Form Leads (`https://dfurn.in/commercial`)
* **`originKey`**: `website:<uuid_or_timestamp_email_hash>`
* **`sourceCategory`**: `"WEBSITE"`
* **`sourceName`**: Form Name (e.g., `"Commercial Workspace Landing Page"`)
* **`propertyType`**: Parsed from dropdown (e.g., `"Commercial Office"`)
* **`brief`**: `"Requirement for 85 workstations, 4 cabins, and 1 boardroom in Bodakdev. Floor plan attached."`
* **`origin.payload`**:
  ```json
  {
    "channel": "WEBSITE",
    "externalId": "web_req_984321",
    "receivedAt": "2026-11-02T15:10:00Z",
    "utm_source": "google",
    "utm_medium": "cpc",
    "utm_campaign": "search_modular_workstations_ahmedabad",
    "gclid": "Cj0KCQjwmv8vBhDOARIsAJ61vgG..."
  }
  ```

#### 2. IndiaMART Push Webhook Leads
* **`originKey`**: `indiamart:<QUERY_ID_OR_LEAD_ID>`
* **`sourceCategory`**: `"INDIAMART"`
* **`sourceName`**: Category Queried (e.g., `"Modular Office Workstation"`)
* **`brief`**: `"IndiaMART Buy Lead: 60 units Linear Workstation needed at Sanand GIDC."`
* **`estimatedBudget`**: Parsed from buyer quantity if provided.
* **`origin.payload`**: Complete raw JSON payload from IndiaMART API for audit trails.

#### 3. Meta Ad Lead Gen Forms
* **`originKey`**: `meta:<leadgen_id>`
* **`sourceCategory`**: `"META_ADS"`
* **`sourceName`**: Campaign Name (e.g., `"Architect_Lookbook_Download_Gujarat"`)
* **`propertyType`**: Answer to form question (e.g., `"Commercial Office"`).

#### 4. Manual / Walk-in / Phone Inquiries
* **`originKey`**: `manual:<epoch_timestamp_salespersonId>`
* **`sourceCategory`**: `"DIRECT"` or `"ARCHITECT"`
* **`sourceName`**: Name of the introducing architect or trade exhibition (e.g., `"ACETECH 2026 Walk-in"`).

---

## 4. Lead Validation, Status Progression, and Auto-Assignment

### A. Stage Progression Lifecycle
The ERP utilizes a dual-axis funnel:
1. **`stage`**: Monotonic high-water mark:
   - **`New`**: Newly ingested, unverified.
   - **`Qualified`**: Sales rep has spoken with the buyer, verified scope > ₹1.5 Lakhs and timeline.
   - **`Quoted`**: Formal component-level BOQ/Quotation delivered to the prospect.
   - **`Converted`**: Purchase Order received, 50% advance confirmed, ready for Job Order creation.
2. **`outcome`**:
   - **`Open`**: Active negotiation.
   - **`Lost`**: Discontinued, requiring mandatory `lostReason` (e.g., *Price Too High, Competitor Chosen, Project Postponed, Budget Cancelled, No Response*).

### B. Auto-Assignment Logic (Round-Robin with Territory Weighting)
When a lead is ingested:
1. **Location Routing**:
   - If lead location is Ahmedabad, Gandhinagar, or GIFT City: Assign to Territory Sales Rep A.
   - If lead location is Vadodara, Surat, or Central Gujarat: Assign to Territory Sales Rep B.
   - If lead is an Institutional / Tender inquiry: Assign to Senior Institutional Manager.
2. **SLA Alarm Trigger**:
   - If an enquiry remains in `stage: "New"` with zero entries in `CommunicationLog` after **30 minutes** during working hours (9:30 AM to 6:30 PM), fire an automated WhatsApp/Slack escalation alert to the Sales Director.

---

## 5. End-to-End Source Attribution and Reporting

To determine exactly which marketing rupee generates cash at the factory bank account, attribution must follow the lead through quotation to final job order:

```
ATTRIBUTION FLOW THROUGH THE ERP OBJECT GRAPH

Enquiry.origin.payload (Stores utm_campaign, gclid, channel)
      │
      ▼
Quotation.enquiryId (Carries forward commercial opportunity value)
      │
      ▼
JobOrder.quotationId (Tracks production, advance received, and invoiced revenue)
```

### Monthly Marketing ROI Report Query Logic
By querying `JobOrder` joined with `Quotation` and `Enquiry`, the business owner can view a monthly P&L attribution table:

```
CHANNEL PROFITABILITY REPORT (Sample Layout)

Channel Source    Leads Ingested   Quotes Sent   Orders Closed   Invoiced Value (₹)   Ad Spend (₹)   ROAS
──────────────────────────────────────────────────────────────────────────────────────────────────────────
Google Ads        68               24            6               ₹38,50,000           ₹75,000        51.3x
IndiaMART         82               18            4               ₹18,20,000           ₹10,000        182.0x
Architects        14               11            5               ₹42,00,000           ₹15,000        280.0x
Organic SEO       22               9             2               ₹12,40,000           ₹0             Infinite
──────────────────────────────────────────────────────────────────────────────────────────────────────────
TOTAL             186              62            17              ₹1,11,10,000         ₹1,00,000      111.1x
```
