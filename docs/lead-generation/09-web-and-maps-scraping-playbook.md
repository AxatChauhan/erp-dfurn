# Web & Google Maps Data Scraping: Tactical Playbook & Compliance Guide

**Target Enterprise**: Dfurn Modular Systems Pvt. Ltd. (https://dfurn.in)  
**Objective**: Systematic extraction of high-intent B2B accounts (Architects, Corporate Expansions, Turnkey Contractors, Schools) across Gujarat and Western India  
**Legal Frameworks**: India DPDP Act 2023 · TRAI TCCCPR (DND Rules) · Google Maps Platform Terms of Service · WhatsApp Business Messaging Policy  

---

## 1. Strategic Verdict: Is Web & Maps Scraping Viable for D'furn?

**Yes, but only as an Account-Based Prospecting engine, never as a mass cold-spam list.**

In high-ticket commercial furniture manufacturing (average contract value: ₹4.5 Lakhs to ₹35+ Lakhs), **blasting unsolicited WhatsApp messages or cold robocalls to scraped mobile numbers will destroy the brand, violate TRAI regulations, and get phone numbers banned within 48 hours**.

However, when executed properly, web and Google Maps scraping provides a continuous, zero-cost pipeline of:
1. Every practicing commercial architecture studio and interior designer within a 50 km radius of Ahmedabad and Vadodara.
2. Every factory and corporate office in regional GIDCs (Sanand, Changodar, Vatva, Kheda) requiring industrial lockers and mobile compactors.
3. Newly incorporated companies and newly completed commercial buildings in GIFT City and SG Highway before competitors discover them.

```
THE SCRAPING TO REVENUE FUNNEL

┌────────────────────────────────────────────────────────┐
│ 1. TARGETED EXTRACTION                                 │
│ Google Maps · GujRERA · MCA / Zauba Corp · Job Boards  │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│ 2. ENRICHMENT & COMPLIANCE FILTER                      │
│ Domain Matching · Corporate Email Lookup · DND Scrub   │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│ 3. INTAKE INTO DFURN ERP PORTAL                        │
│ Tagged as sourceCategory: "OUTBOUND"                   │
│ Deduplication via originKey: scrape:gmaps:<place_id>   │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│ 4. MULTI-TOUCH ETHICAL OUTREACH                        │
│ Physical Specifier Kit Dispatch · LinkedIn · Reception │
└────────────────────────────────────────────────────────┘
```

---

## 2. The Five Highest-Yield Scraping Targets for D'furn

### Target 1: Google Maps Commercial Ecosystem (Local Specification Network)
* **What to Search & Extract**:
  - Search queries:
    - `"interior designers in Bodakdev Ahmedabad"`
    - `"architects in SG Highway Ahmedabad"`
    - `"commercial interior designers in Surat"`
    - `"turnkey interior contractors in Vadodara"`
    - `"corporate offices in GIFT City Gandhinagar"`
* **Data Fields Extracted**:
  - `Place_ID` (Permanent unique identifier for deduplication)
  - `Business_Name` (e.g. "Studio Design Matrix")
  - `Category` (e.g. "Interior Designer", "Architectural Designer")
  - `Full_Address` & `Pincode` (Crucial for dispatching physical Specifier Finish Boxes)
  - `Phone_Number` (Usually official studio landline or reception desk)
  - `Website_URL` (Used for domain enrichment and email discovery)
  - `Google_Rating` & `Review_Count` (Used to prioritize high-reputation studios: 4.5+ stars with 20+ reviews)

### Target 2: GujRERA Commercial Project Registry (New Construction Pipeline)
* **Data Source**: Gujarat Real Estate Regulatory Authority public portal (`gujrera.gujarat.gov.in`).
* **What to Extract**:
  - Commercial projects receiving **Occupancy Certificates (OC)** or final completion status along SG Highway, Corporate Road, Sindhu Bhavan, and GIFT City.
  - Builder / Promoter legal entity name, project address, approved commercial floor plates.
* **Why It Works**: When a commercial building gets its Occupancy Certificate, corporate tenants take possession and begin modular furniture fit-outs within 30 to 90 days.

### Target 3: MCA Corporate Registry / Zauba Corp (Newly Registered Companies)
* **Data Source**: Public records on Ministry of Corporate Affairs, Zauba Corp, or Tofler.
* **Filter Criteria**:
  - Newly incorporated Private Limited companies in Gujarat (Ahmedabad, Gandhinagar, Surat, Vadodara) within the last 90 days.
  - Authorized / Paid-up Capital > ₹25 Lakhs.
* **Why It Works**: A newly incorporated company with ₹25L+ capital that has leased office space is actively sourcing desks, conference tables, and chairs.

### Target 4: Job Portal Bulk Hiring Signals (Naukri, LinkedIn Jobs)
* **Data Source**: Public job postings on Naukri.com, LinkedIn, and Indeed.
* **Search Queries**:
  - `"hiring software engineers" + "Ahmedabad"`
  - `"bulk hiring BPO" + "Gandhinagar"`
  - `"expanding operations" + "Surat"`
* **Why It Works**: A tech firm posting 50 to 100 new technical roles in Ahmedabad has an immediate, unbudgeted requirement for 50 to 100 modular workstations.

### Target 5: GIDC Industrial Directory (Industrial Storage & Lockers)
* **Data Source**: Public Gujarat Industrial Development Corporation (GIDC) company directories (Sanand, Changodar, Vatva, Naroda, Kheda).
* **What to Extract**: Heavy manufacturing plants, pharmaceutical testing units, auto-component makers.
* **Product Match**: Heavy-duty steel staff lockers, mobile compactors, tool cabinets, and supervisor cabin desks.

---

## 3. Tooling and Technical Workflow: Budget-Conscious Extraction

To avoid expensive enterprise subscriptions, D'furn can run a high-volume extraction engine using free and pay-as-you-go tools costing under ₹3,000 per month:

```
TECHNICAL EXTRACTION & ENRICHMENT PIPELINE

Google Maps Search Queries (e.g. "architects ahmedabad")
                    │
                    ▼
┌────────────────────────────────────────────────────────┐
│ Apify Google Maps Scraper (Pay-per-result: ~$4/1,000)  │
│ Yields: Place ID, Business Name, Address, Phone, Web   │
└───────────────────┬────────────────────────────────────┘
                    │
                    ▼
┌────────────────────────────────────────────────────────┐
│ Domain Enrichment: Apollo.io / Hunter.io (Free Tier)   │
│ Takes Website URL ──► Extracts Corporate Procurement   │
│ and Principal Architect Emails                         │
└───────────────────┬────────────────────────────────────┘
                    │
                    ▼
┌────────────────────────────────────────────────────────┐
│ Data Cleaning & Validation Script (Node.js)            │
│ • Validates 10-digit Indian phone structure            │
│ • Formats address to Line1, City, Pincode              │
│ • Generates originKey: scrape:gmaps:<place_id>         │
└───────────────────┬────────────────────────────────────┘
                    │
                    ▼
┌────────────────────────────────────────────────────────┐
│ Dfurn ERP Bulk Ingest (POST /api/leads/webhook)        │
│ Stored in Enquiry table (stage: "New", outcome: "Open") │
└────────────────────────────────────────────────────────┘
```

### Pay-As-You-Go Scraping Stack
1. **Apify Google Maps Scraper (`compass/crawler-google-places`)**:
   - Costs approximately $3 to $5 per 1,000 complete business records.
   - Extracts complete Google Business data without getting your personal Google account IP banned.
2. **Apollo.io (Free / Starter Tier - $49/mo)**:
   - Takes scraped architectural studio websites (e.g. `xyzarchitects.com`) and discovers verified work email addresses for the Principal Architect and Project Managers.
3. **Google Sheets / Node.js Cleaner**:
   - Deduplicates records and cleans data before pushing to ERP.

---

## 4. Legal & Regulatory Compliance Framework in India

Any lead generation strategy utilizing scraped data must navigate India's strict regulatory boundaries:

```
LEGAL COMPLIANCE MATRIX FOR SCRAPED DATA IN INDIA

REGULATION / STATUTE       COMPLIANCE RISK LEVEL   MANDATORY SAFEGUARD
──────────────────────────────────────────────────────────────────────────────────────────
Digital Personal Data      HIGH (Personal Data)    • Only scrape public corporate entity data
Protection Act (DPDP 2023) LOW (B2B Public Data)   • Do NOT scrape private individuals' personal numbers
                                                   • Must provide instant opt-out / erasure

TRAI / TCCCPR              CRITICAL                • Never make cold telemarketing calls to
(DND / NDNC Regulations)   (Fines & Disconnection)   numbers registered on the National DND
                                                   • Call official corporate landlines only
                                                   • Route commercial SMS via DLT headers only

WhatsApp Business          CRITICAL                • NEVER blast unsolicited WhatsApp messages
Messaging Policy           (Account Banning)         to scraped mobile numbers
                                                   • WhatsApp is strictly for warm inbound opt-ins

Google Maps Platform       MEDIUM                  • Use scraping proxies (Apify) or official
Terms of Service           (IP Blacklisting)         Places API; never scrape from company IP
──────────────────────────────────────────────────────────────────────────────────────────
```

### The "Personal vs. Corporate" Legal Boundary
Under Section 2(t) of the DPDP Act 2023, personal data is data about an *individual* who is identifiable. 
- **Illegal**: Scraping a private freelance designer's personal mobile number and personal Gmail address without consent.
- **Compliant**: Scraping the publicly listed corporate headquarters address, official contact email (`info@xyzarchitects.in`), and landline of a registered architecture firm or corporate enterprise.

---

## 5. The Ethical Multi-Touch Outreach Sequence (Converting Scraped Leads)

The biggest failure in scraped lead generation is sending a generic cold email saying *"We sell office furniture, please see attached catalog."* This yields a 0.2% response rate.

Instead, execute the **High-Touch Physical + Digital Prospecting Model**:

### Touch 1: The "Architect Trojan Horse" (Physical Mailer · 100% Compliant)
* Because Google Maps provides the **verified physical studio address**, D'furn can bypass all digital spam filters and DND barriers legally.
* **Action**: Dispatch a compact, premium courier envelope directly to the scraped studio address:
  - Addressed to: *The Principal Architect / Senior Interior Specifier*.
  - Contents: A high-end printed 4-page *2026 Commercial Finish Palette Card* containing 3 real woodgrain laminate chips, 1 matte black powder-coated steel sample, and a personalized letter:
    > *"Dear Ar. [Name], we operate a 48,000 sq. ft. dual-processing manufacturing campus in Kheda. When executing commercial turnkey workspaces, custom dimensions and edge-banding delays often hurt deadlines. We guarantee 24-hour BOQ estimation and 21-day factory delivery for Ahmedabad design studios. Scan the QR code to request a complimentary Full Specifier Finish Box."*

### Touch 2: Targeted LinkedIn Connection (Day 3)
* Search the Principal Architect or Corporate Facilities Head on LinkedIn.
* Connection Note: *"Hi [Name], we couriered our 2026 Material Finish card to your Bodakdev studio earlier this week. Would love to connect and share our AutoCAD workstation blocks library."*

### Touch 3: Corporate Reception Landline Call (Day 5)
* Call the official studio landline obtained from Google Maps:
  > **Sales Rep**: "Good morning. This is [Name] calling from D'furn Modular Systems in Bodakdev. We dispatched our commercial workstation specifier finish kit to Ar. [Architect Name] on Tuesday. I am calling to confirm if the courier reached his desk safely, and whether your studio currently has any ongoing commercial office layouts requiring component BOQ pricing?"

---

## 6. ERP Lead Portal Integration for Scraped Accounts

When scraped data is ingested into the Dfurn ERP, it must be isolated from warm inbound leads to maintain clean conversion reporting:

```
DATABASE MAPPING FOR SCRAPED LEADS (Prisma Model: Enquiry)

Field Name         Stored Value
──────────────────────────────────────────────────────────────────────────────────────────
sourceCategory     "OUTBOUND"
sourceName         "Maps Scraped: Architects Bodakdev" (or "GujRERA Commercial Monitor")
originKey          lower("scrape:gmaps:" + place_id)  (Prevents duplicate re-scraping)
stage              "New"
outcome            "Open"
propertyType       "Commercial Office" (or "Institutional" / "Hospitality")
brief              "Extracted via Google Maps: 4.8 star rated studio, 12 reviews. Website: studioxyz.in"
origin.payload     {
                     "channel": "OUTBOUND",
                     "subChannel": "GOOGLE_MAPS_SCRAPE",
                     "googlePlaceId": "ChIJN1t_tDeuEmsRUsoyG83frY4",
                     "rating": 4.8,
                     "reviewCount": 18,
                     "scrapedDate": "2026-11-02",
                     "enrichmentStatus": "PENDING_PHYSICAL_DISPATCH"
                   }
```

### Lead Scoring Adjustment for Scraped Data
- Initial CHANCE score: **30 points** (Unqualified / Cold).
- When physical Specifier Box courier is confirmed delivered: Add +15 points (**45 points** · Warm).
- When the architect scans the QR code or replies to LinkedIn outreach: Add +30 points (**75 points** · Hot MQL).
