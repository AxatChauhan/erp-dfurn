# Master Blueprint & Implementation Plan: D'furn 100% Online Interior Designer & Architect Lead Engine

**Target Enterprise**: Dfurn Modular Systems Pvt. Ltd. (https://dfurn.in)  
**Corporate Office**: Bodakdev, Ahmedabad, Gujarat · 380054  
**Manufacturing Plant**: 48,000 sq. ft. Facility, Kheda, Gujarat  
**Target Specifier Persona**: Commercial Interior Designers, Corporate Workplace Architects & Turnkey Design-and-Build Principals  
**Operating Constraint**: **100% Online Only** · Strictly zero physical mailers, sample cards, or couriers · All digital touchpoints (2D/3D CAD & BIM Library, 24-Hour BOQ Turnaround, LinkedIn ABM, Verified 1-to-1 Corporate Email, WhatsApp CAD Dropzone, and Virtual Plant Showcase)  
**Design Mandate Compliance**: Next.js 16 / React 19 Alignment · Dual-Axis Funnel (`stage` and `outcome`) · Active Black (`#000000`) Pills · Orange (`#FF7700`) CTAs · `L B H mm` Dimensions  

---

## 1. Strategic Foundation: The Online Specifier Multiplier Model

In contract modular furniture manufacturing, selling directly to corporate end-clients requires chasing individual companies one by one. Each client represents a single, transactional purchase that must be re-won from scratch every 5 to 7 years.

In contrast, **Commercial Interior Designers and Workplace Architects are Multiplier Specifiers**:
- A single active commercial design studio in Ahmedabad, Gandhinagar, or GIFT City designs and specifies **4 to 8 corporate office fit-outs per year**.
- Once an architect establishes trust with D'furn's engineering team, D'furn is written directly into their client **Bill of Quantities (BOQ) specifications** (e.g. *"Workstations and storage units as per D'furn Model DF-WS-01 or approved equivalent"*), effectively locking out unapproved competitors.
- Sourcing 25 active architectural partners across Gujarat generates **10 to 15 recurring turnkey quotation opportunities per month**, fully utilizing the Kheda factory's 750T press brake and panel processing capacity.

```
THE SPECIFIER MULTIPLIER COMPARISON

Direct Corporate Client  ──► 1 One-Off Office Order (₹8 Lakhs to ₹25 Lakhs)
1 Commercial Architect   ──► 4 to 8 Recurring Corporate Projects / Year (₹35 Lakhs to ₹1.5 Cr Annual GMV)
25 Partnered Architects  ──► 100+ Recurring Commercial Opportunities / Year (₹8 Cr to ₹15 Cr Pipeline)
```

### Why a "100% Online" Strategy Outperforms Physical Outreach for Architects
1. **Architects Live in CAD and BIM, Not Mailrooms**:
   - Modern commercial architects design in AutoCAD (`.dwg`), Autodesk Revit (`.rfa`), SketchUp (`.skp`), and 3ds Max / Enscape.
   - Physical samples and paper brochures sent via courier frequently end up discarded or forgotten at reception desks. In contrast, **ready-to-drop 2D/3D CAD blocks and BIM families loaded directly into an architect's digital toolset get used immediately in active layouts**.
2. **The 24-Hour BOQ Estimation Pain Point**:
   - When pitching corporate clients, architects are under extreme pressure to submit competitive budgets. Local vendors take 5 to 7 days to price a furniture layout.
   - D'furn's online offer: **"Upload your .dwg or PDF layout, get a fully itemized factory BOQ with 3D workstation elevations in 24 hours – zero cost, no obligation."** This provides immediate, tangible utility that wins the specification.
3. **PBR Digital Materials for Photorealistic 3D Renders**:
   - Instead of physical wood chips, 3D visualizers need seamless, high-resolution **PBR (Physically Based Rendering) texture maps** (Merino/Greenlam laminate codes and powder-coat RAL colors) to render client presentations. Delivering these digitally provides instant value to their drafting team.
4. **Zero Overhead & Instant Velocity**:
   - Physical print and courier cycles take 7 to 14 days and carry recurring printing and dispatch costs. An online engine operates at **₹0 marginal cost**, can be executed immediately, and tracks every click, download, and layout upload in real time.

---

## 2. End-to-End System Architecture (100% Online)

The D'furn Specifier Lead Engine operates as an integrated, multi-stage automated pipeline built entirely with zero-license-cost open-source tools and D'furn's Next.js 16 ERP infrastructure.

```mermaid
flowchart TD
    subgraph STAGE_1["Stage 1: Multi-Source Online Discovery"]
        A1["12-Week Geographic Micro-Grid"] --> B1["gosom/google-maps-scraper (Docker / Go CDP)"]
        A2["Google Dorks & Registry Queries"] --> B2["CoA / IIID Directory Scraper"]
        A3["Job Board Commercial Signals"] --> B3["Naukri / LinkedIn CAD Drafter Postings"]
        B1 & B2 & B3 --> C["Consolidated Studio Records (Name, City, Phone, Web, LinkedIn)"]
    end

    subgraph STAGE_2["Stage 2: AI Cognitive Portfolio Auditing"]
        C --> D["unclecode/crawl4ai (Async Python + Chromium)"]
        D --> E["Extract & Strip DOM (Nav, Footers, Styling)"]
        E --> F{"Commercial Workplace Filter"}
        F -->|"Residential Only (2BHK / Kitchens)"| G["Auto-Discard: outcome: Lost (Residential Only)"]
        F -->|"Commercial / Office Confirmed"| H["LLM Extraction: Principal Name, Projects, Scale, Specs"]
    end

    subgraph STAGE_3["Stage 3: Deliverability & Contact Hygiene"]
        H --> I["check-if-email-exists (Rust SMTP Handshake)"]
        I --> J["TRAI DND Scrub & E.164 Phone Normalization"]
        J --> K["LinkedIn Profile Resolution for Principal Architect"]
    end

    subgraph STAGE_4["Stage 4: Industrial 5D Lead Scoring & Tiering"]
        K --> L["Compute 5D Score: Fit 25%, Volume 30%, Authority 20%, Urgency 15%, Digital 10%"]
        L --> M{"Tier Assignment"}
        M -->|"Tier A+ (Score 85-100)"| N1["High-Touch 1-to-1 LinkedIn ABM + Direct Email"]
        M -->|"Tier A (Score 70-84)"| N2["1-to-1 Corporate Email + CAD Library Invite"]
        M -->|"Tier B (Score 55-69)"| N3["Automated Digital CAD Pack Invitation"]
        M -->|"Tier C/D (< 55 pts)"| N4["Nurture Queue / Disqualified"]
    end

    subgraph STAGE_5["Stage 5: Dfurn ERP Automated Ingestion"]
        N1 & N2 & N3 --> O["POST /api/leads/webhook (Idempotent via originKey)"]
        O --> P["Prisma Enquiry Record Created (stage: New, outcome: Open)"]
        P --> Q["Territory Account Manager Auto-Assigned"]
    end

    subgraph STAGE_6["Stage 6: 100% Online Conversion Cadence"]
        Q --> R1["Touch 1: Personalized LinkedIn ABM to Principal Architect"]
        Q --> R2["Touch 2: Verified 1-to-1 Corporate Email (CAD Library Access)"]
        R2 --> S["Specifier Downloads DWG / Revit Library (dfurn.in/specifiers/cad-library)"]
        S --> T["Touch 3: 24-Hour BOQ Turnaround Offer (Upload Active Layout)"]
        T --> U{"Layout Uploaded?"}
        U -->|"Yes"| V["Stage Advances to: Qualified ──► Engineering Generates 24h BOQ (stage: Quoted)"]
        U -->|"Browsed Only"| W["Touch 4: WhatsApp High-Res PBR Material Texture Pack"]
        W --> X["Touch 5: 4K Virtual Plant Tour & 3D Interactive Configurator"]
    end
```

---

## 3. Online Lead Ingestion & Discovery Layer

### A. Geographic Micro-Grid Discovery (`gosom/google-maps-scraper`)
High-speed extraction without manual clicking or expensive SaaS subscriptions.

* **Deployment**: Run locally in Docker with zero setup overhead:
  ```bash
  docker run -d --name gmaps-scraper -p 8080:8080 gosom/google-maps-scraper
  ```
* **Search Grid Parameters (Targeting Ahmedabad & Corporate Hubs)**:
  - Micro-Grid 1: Bodakdev, Judges Bungalow, Sandesh Press Rd (`"commercial interior architects Bodakdev Ahmedabad"`)
  - Micro-Grid 2: SG Highway, Prahlad Nagar, Makarba (`"corporate interior designers Prahlad Nagar Ahmedabad"`)
  - Micro-Grid 3: Sindhu Bhavan Road, Ambli, Bopal (`"workplace architects Sindhu Bhavan Road Ahmedabad"`)
  - Micro-Grid 4: Ashram Road, Navrangpura, CG Road (`"turnkey commercial interior designers CG Road Ahmedabad"`)
  - Micro-Grid 5: GIFT City & Gandhinagar SEZ (`"commercial architects GIFT City Gandhinagar"`)
  - Micro-Grid 6: Vadodara Corporate Corridor (Alkapuri, Gotri, Old Padra Road)
  - Micro-Grid 7: Surat Diamond Bourse & Vesu Commercial Corridor
* **Fields Extracted**: `place_id`, `title`, `address`, `phone`, `website`, `rating`, `reviews_count`, `latitude`, `longitude`.

### B. Google Dorks for Architect Email & Directory Harvesting
Free, 1-click precision scraping queries executed in Chrome console:
```text
# Dork 1: Commercial Architects in Gujarat on LinkedIn
site:linkedin.com/in/ ("Principal Architect" OR "Founding Partner" OR "Design Director") ("commercial interiors" OR "corporate office") ("Ahmedabad" OR "Gandhinagar" OR "GIFT City")

# Dork 2: Studio Websites with Direct Contact Info
site:.in ("commercial interior" OR "office fitout") ("Bodakdev" OR "Sindhu Bhavan" OR "Prahlad Nagar") ("contact@" OR "projects@" OR "info@")

# Dork 3: Council of Architecture (CoA) Registered Architects
site:coa.gov.in/ "Ahmedabad" "Architect" "CA/"
```

### C. Commercial Intent Signal Detection (Job Boards)
Firms hiring commercial drafting staff are actively swamped with office fit-out projects:
* Query: `site:naukri.com ("commercial interior designer" OR "workplace CAD drafter") "Ahmedabad"`
* When a studio is hiring CAD drafters, they have immediate workstation layout pressure and are 3x more receptive to D'furn's ready-to-drop CAD blocks and 24-hour BOQ estimation support.

---

## 4. AI Cognitive Portfolio Auditing Layer (`unclecode/crawl4ai`)

The primary failure point of traditional web scraping is that 70% of scraped "interior designers" specialize exclusively in residential apartments, modular kitchens, and private bungalows. D'furn manufactures contract-grade commercial modular furniture. Contacting residential designers wastes sales bandwidth.

`crawl4ai` inspects the studio's live website, downloads portfolio project summaries, and applies an LLM extraction schema to classify the firm.

### Implementation: `scripts/lead-engine/audit_studios.py`

```python
import asyncio
import json
import re
from typing import List, Optional
from pydantic import BaseModel, Field
from crawl4ai import AsyncWebCrawler
from crawl4ai.extraction_strategy import LLMExtractionStrategy

class StudioIntelligence(BaseModel):
    is_commercial_specifier: bool = Field(
        description="True if firm designs corporate offices, IT parks, commercial workspaces, or institutions. False if strictly residential."
    )
    studio_type: str = Field(
        description="Categorization: 'Commercial Workplace', 'Turnkey Design-and-Build', 'Mixed Commercial/Residential', or 'Pure Residential'"
    )
    principal_architect_name: Optional[str] = Field(
        description="Name of the lead architect, founder, or design director."
    )
    commercial_projects: List[str] = Field(
        default_factory=list,
        description="Names or descriptions of corporate office projects executed (e.g. '8,000 sq ft IT office at Sindhu Bhavan')."
    )
    specifies_modular_furniture: bool = Field(
        description="True if portfolio exhibits linear workstations, acoustic desk dividers, metal conference tables, or executive storage."
    )
    preferred_finishes: List[str] = Field(
        default_factory=list,
        description="Materials mentioned: powder-coated steel understructures, laminate tops, acoustic felt, glass partitions."
    )
    estimated_firm_scale: str = Field(
        description="Firm size: 'Boutique (<5 team)', 'Mid-scale (5-20 team)', 'Large Commercial Firm (20+ team)'"
    )
    disqualification_reason: Optional[str] = Field(
        description="If not commercial, state why (e.g. 'Only exhibits 2BHK/3BHK residential interiors and kitchens')."
    )

AUDIT_INSTRUCTION = """
You are an expert procurement auditor for D'furn Modular Systems, an enterprise modular furniture plant in Gujarat.
Analyze this architecture and interior design studio's website content:

1. HARD GATE: Does this firm design commercial office spaces, corporate headquarters, IT fit-outs, or commercial institutions?
   - If they ONLY showcase residential apartments, villas, modular kitchens, and bedrooms, set is_commercial_specifier = False.
2. Extract the Principal Architect, Founding Partner, or Design Director's full name.
3. Identify commercial office projects they have completed with square footages or corporate locations.
4. Note whether they design modular workstations, meeting pods, or contract furniture.
5. Identify material preferences (metal powder-coating, prelaminate, veneer, acoustics).
"""

async def audit_designer_website(website_url: str) -> Optional[dict]:
    strategy = LLMExtractionStrategy(
        provider="google/gemini-1.5-flash",
        schema=StudioIntelligence.model_json_schema(),
        instruction=AUDIT_INSTRUCTION
    )

    async with AsyncWebCrawler(headless=True, verbose=False) as crawler:
        result = await crawler.arun(
            url=website_url,
            extraction_strategy=strategy,
            bypass_cache=True
        )

        if not result.success or not result.extracted_content:
            return None

        try:
            return json.loads(result.extracted_content)
        except Exception:
            return None
```

---

## 5. Deliverability, Contact Hygiene & Identity Verification

To protect `dfurn.in`'s corporate email domain reputation and ensure zero bounced outreach, every extracted contact undergoes triple verification before entering the CRM.

### A. Rust-Based SMTP Handshake (`check-if-email-exists`)
* **Tool**: Open-source CLI `reacherhq/check-if-email-exists`.
* **Mechanism**: Performs RFC-compliant syntax checking, DNS MX record query, disposable domain detection, and SMTP `RCPT TO` handshake without sending an email.
* **Execution**:
  ```bash
  check-if-email-exists snehal@studiopraxis.in --output-format json
  ```
* **Acceptance Rule**: Only records with `smtp: { status: "Ok" }` and `is_disposable: false` advance. Catch-all and bounced servers are flagged for LinkedIn-first contact.

### B. Phone & DND Normalization
* Standardize all studio landlines and mobiles to E.164 (`+91 98250 12345`).
* Identify mobile vs. landline numbers. Mobile numbers are checked against TRAI DND before any manual WhatsApp contact.

### C. LinkedIn Profile Cross-Matching
* Using the extracted `principal_architect_name` and `studioName`, the script queries LinkedIn Public Search:
  `https://www.linkedin.com/search/results/people/?keywords={principal_name}+{studio_name}`
* Records the direct LinkedIn profile URL for personalized ABM connection.

---

## 6. Industrial 5D Lead Scoring & Online Tiering Matrix

Every audited design studio is evaluated across 5 contract-furniture dimensions:

$$\text{Composite Score} = (Fit \times 0.25) + (Scale \times 0.30) + (Authority \times 0.20) + (Readiness \times 0.15) + (Digital \times 0.10)$$

```
DIMENSION 1: COMMERCIAL WORKPLACE FIT (Weight: 25% · Max 100 pts)
├── Pure Corporate Office & IT Workplace Specialist: 100 pts
├── Turnkey Design-and-Build Commercial: 85 pts
├── Mixed Commercial & High-End Residential: 60 pts
└── Pure Residential (Villas / 2BHK / Kitchens): 0 pts (IMMEDIATE DISQUALIFICATION GATE)

DIMENSION 2: PROJECT SCALE & WORKSTATION VOLUME (Weight: 30% · Max 100 pts)
├── Large Enterprise Fit-Outs (> 15,000 sq. ft. / 150+ workstations): 100 pts
├── Mid-Market Offices (4,000 to 15,000 sq. ft. / 40 to 150 workstations): 80 pts
├── Boutique Commercial (1,000 to 4,000 sq. ft. / 10 to 40 workstations): 50 pts
└── Small Retail / Kiosks (< 1,000 sq. ft.): 20 pts

DIMENSION 3: SPECIFIER AUTHORITY & KEY DECISION MAKER (Weight: 20% · Max 100 pts)
├── Principal Architect / Founder verified with LinkedIn & direct corporate email: 100 pts
├── Senior Workplace Interior Designer / Studio Lead: 75 pts
├── Junior CAD Drafter / Visualizer: 40 pts
└── Generic info@ / studio@ inbox only: 25 pts

DIMENSION 4: DRAWING READINESS & ACTIVE PIPELINE (Weight: 15% · Max 100 pts)
├── Active ongoing corporate project mentioned on social/website: 100 pts
├── Firm actively hiring commercial CAD drafters: 85 pts
├── General portfolio updates within past 6 months: 60 pts
└── Dormant studio (no portfolio update in > 24 months): 20 pts

DIMENSION 5: DIGITAL RESPONSIVENESS & TECH ADOPTION (Weight: 10% · Max 100 pts)
├── Active LinkedIn presence + modern responsive website with DWG/BIM references: 100 pts
├── Standard active website: 70 pts
└── Minimal web presence (social page only): 40 pts
```

### Lead Tier Assignments & Digital Workflows

| Lead Tier | Score Range | Classification | Online Engagement Workflow |
| :--- | :--- | :--- | :--- |
| **Tier A+** | **85 to 100 pts** | **Enterprise Commercial Partner** | 1-to-1 Principal Architect LinkedIn ABM + Personalized Email from D'furn Director + Priority 24-Hour BOQ Turnaround Offer |
| **Tier A** | **70 to 84 pts** | **Core Commercial Studio** | Verified 1-to-1 Corporate Email + Direct Link to Specifier CAD/BIM Library + Follow-up on active floor plans |
| **Tier B** | **55 to 69 pts** | **Boutique Workplace Studio** | Automated Digital CAD Library Invitation + High-Resolution PBR Material Texture Pack |
| **Tier C/D** | **< 55 pts** | **Low Fit / Residential** | Routed to long-term newsletter nurture or permanently disqualified (`outcome: Lost (Residential Only)`) |

---

## 7. Dfurn ERP Webhook Ingestion (`POST /api/leads/webhook`)

All qualified leads from Stage 4 are posted to the Dfurn ERP Route Handler:

```typescript
// Location: src/app/api/leads/webhook/route.ts
// Handles automated ingestion, idempotency deduplication, and Prisma Enquiry creation

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      sourceCategory,
      sourceName,
      originKey,
      propertyType,
      stage,
      outcome,
      brief,
      estimatedBudget,
      origin
    } = body;

    // Idempotency check: Prevent duplicate lead entry across recurring scrape runs
    if (!originKey) {
      return NextResponse.json({ error: 'originKey is required for idempotency' }, { status: 400 });
    }

    const existingEnquiry = await prisma.enquiry.findUnique({
      where: { originKey }
    });

    if (existingEnquiry) {
      return NextResponse.json({
        message: 'Lead already exists. Idempotency preserved.',
        enquiryId: existingEnquiry.id,
        isDuplicate: true
      }, { status: 200 });
    }

    // Create new Enquiry record in Dfurn ERP
    const newEnquiry = await prisma.enquiry.create({
      data: {
        sourceCategory: sourceCategory || 'ARCHITECT',
        sourceName: sourceName || 'Automated Specifier Engine',
        originKey,
        propertyType: propertyType || 'Commercial Office',
        stage: stage || 'New',
        outcome: outcome || 'Open',
        brief,
        estimatedBudget: estimatedBudget || null,
        origin: origin || {}
      }
    });

    return NextResponse.json({
      message: 'Specifier lead ingested successfully.',
      enquiryId: newEnquiry.id,
      isDuplicate: false
    }, { status: 201 });

  } catch (error: any) {
    console.error('Lead webhook ingestion error:', error);
    return NextResponse.json({ error: 'Internal Server Error', details: error.message }, { status: 500 });
  }
}
```

### Ingestion Payload Schema (Tier A+ Studio Example)

```json
{
  "sourceCategory": "ARCHITECT",
  "sourceName": "Maps Scraped: Bodakdev Architects",
  "originKey": "scrape:gmaps:ChIJN1t_tDeuEmsRUsoyG83frY4",
  "propertyType": "Commercial Office",
  "stage": "New",
  "outcome": "Open",
  "brief": "Studio Praxis (Bodakdev, Ahmedabad). Commercial interior architects. Principal: Ar. Snehal Patel. Executed 12,000 sq. ft. corporate workspace on Sindhu Bhavan Road. Actively hiring workplace CAD drafters.",
  "estimatedBudget": 2400000.00,
  "origin": {
    "channel": "ARCHITECT",
    "subChannel": "GOOGLE_MAPS_SCRAPE",
    "googlePlaceId": "ChIJN1t_tDeuEmsRUsoyG83frY4",
    "studioName": "Studio Praxis",
    "principalArchitect": "Ar. Snehal Patel",
    "principalLinkedIn": "https://linkedin.com/in/snehal-patel-architect",
    "studioAddress": "402, Akshar Square, Sandesh Press Rd, Bodakdev, Ahmedabad · 380054",
    "phone": "+919825012345",
    "email": "snehal@studiopraxis.in",
    "emailDeliverability": "SMTP_OK",
    "compositeScore": 92,
    "leadTier": "A+",
    "materialPreference": "Matte Black Powder-Coated MS Legs + Prelam Highland Pine",
    "currentDigitalTouchpoint": "TOUCH_1_LINKEDIN_ABM",
    "digitalAssetDelivered": null
  }
}
```

---

## 8. The Online Specifier Portal (`dfurn.in/specifiers/cad-library`)

The anchor of the 100% online strategy is a dedicated high-performance portal hosted on `dfurn.in`. It gives commercial interior designers an immediate reason to bookmark D'furn and share it across their drafting team.

### Portal Architecture & Features
1. **Instant 2D/3D CAD & BIM Block Downloads**:
   - Clean, organized directory of `.dwg` AutoCAD blocks and `.rfa` Revit BIM families.
   - Organized by commercial furniture category:
     - Linear Back-to-Back Workstation Clusters (4-seater, 6-seater, 8-seater) with integrated wire raceway specifications (`L 1200 × B 600 × H 750 mm`).
     - 120-Degree Collaborative Workstations with privacy screens.
     - Executive Cabin Desks with return units and credenzas (`L 1800 × B 900 × H 750 mm`).
     - Conference & Boardroom Tables with pop-up power modules (`L 3600 × B 1200 × H 750 mm`).
     - Modular Acoustic Phone Booths & Meeting Pods.
2. **Seamless PBR Material Texture Pack**:
   - High-resolution (4K) seamless texture maps for 3D visualizers:
     - 12 Premium Woodgrain Prelaminate Finishes (Natural Teak, Highland Pine, Smoked Walnut, Bavarian Beech).
     - 4 Architectural Powder-Coat Understructure Finishes (Matte Jet Black RAL 9005, Textured Slate Grey RAL 7016, Crisp Pure White RAL 9010, Brushed Champagne Gold).
     - 8 Acoustic Felt Screen Swatches with exact NRC ratings.
3. **The 24-Hour Factory BOQ Upload Dropzone**:
   - *"Have an active commercial floor plan? Drag and drop your .dwg or .pdf layout below. D'furn's engineering team will return a complete, itemized modular furniture BOQ with 3D workstation elevations in 24 hours – zero cost, no obligation."*
   - Captures: Architect Name, Studio Name, Project City, Est. Workstation Count, File Upload (`.dwg`, `.pdf`, `.xlsx`).
   - Auto-creates an Enquiry in Dfurn ERP with `stage: Qualified` and alerts the commercial estimation team immediately.

### Next.js Specifier Portal Wireframe & Component Layout

```
+-----------------------------------------------------------------------------------+
|  D'FURN MODULAR SYSTEMS                        [CAD Library] [24h BOQ] [Contact]   |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  DESIGNED FOR COMMERCIAL ARCHITECTS & INTERIOR DESIGNERS                         |
|  Direct-from-Plant Modular Workstations, BIM Models & Rapid 24-Hour BOQs         |
|                                                                                   |
|  [ Download 2D/3D CAD Pack (.ZIP) ]       [ Upload Active Layout for 24h BOQ ]   |
|                                                                                   |
+-----------------------------------------------------------------------------------+
|  INSTANT CAD & BIM DOWNLOADS (Click to download .DWG / .RFA)                      |
|                                                                                   |
|  +--------------------+  +--------------------+  +--------------------+          |
|  | Linear Benching    |  | 120-Degree Clusters|  | Executive Cabins   |          |
|  | 4/6-Seater Pods    |  | Collaborative Pods |  | Desks & Credenzas  |          |
|  | .DWG · .RFA · 4.2MB|  | .DWG · .RFA · 6.1MB|  | .DWG · .RFA · 3.8MB|          |
|  | [ Download Block ] |  | [ Download Block ] |  | [ Download Block ] |          |
|  +--------------------+  +--------------------+  +--------------------+          |
+-----------------------------------------------------------------------------------+
|  THE 24-HOUR FACTORY BOQ DROPZONE                                                 |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  |                                                                             |  |
|  |   DRAG & DROP YOUR OFFICE LAYOUT HERE (.DWG, .PDF, .DXF)                    |  |
|  |   Our drafting engineers return itemized workstation costing in 24 hours     |  |
|  |                                                                             |  |
|  |   [ Browse Files ]                                                          |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  Studio Name: [________________]   Principal Architect: [____________________]    |
|  Work Email:  [________________]   Mobile Number:       [____________________]    |
|  Project City:[Ahmedabad / GIFT City] Workstation Count:[ 50 - 150 Seats     v]   |
|                                                                                   |
|                                    [ SUBMIT FOR 24-HOUR FACTORY PRICING ]        |
+-----------------------------------------------------------------------------------+
```

---

## 9. Word-for-Word 100% Online Outreach & Activation Sequences

Every digital touchpoint is engineered to respect the architect's professional stature, avoid aggressive sales pitching, and lead with technical utility.

---

### Sequence A: Personalized 1-to-1 LinkedIn ABM (For Principal Architects)

#### Step 1: Personalized LinkedIn Connection Request (< 300 characters)
*Trigger: Sent to Principal Architect within 24 hours of Stage 4 scoring.*
```text
Hi Ar. [Architect_Last_Name], admired your team's workplace design on the [Recent_Commercial_Project] project in [City]. We operate a 48,000 sq ft modular furniture manufacturing plant in Kheda and maintain a free AutoCAD/Revit BIM workstation library for commercial architects. Would love to connect.
```

#### Step 2: 1-to-1 Follow-up Message (Upon Connection Acceptance)
*Trigger: 4 hours after connection acceptance.*
```text
Hi Ar. [Architect_First_Name],

Thank you for connecting. 

To save your drafting team time when laying out commercial floor plans, we have made our entire 2026 Commercial Modular Workstation library available in native 2D AutoCAD (.dwg) and 3D Revit (.rfa) formats:

https://dfurn.in/specifiers/cad-library

The library includes:
- Linear 4-seater and 6-seater clusters with integrated 65mm wire raceways
- 120-degree collaborative workstations with acoustic screen details
- High-res seamless PBR texture maps for your 3D visualizers (V-Ray / Enscape)

If your studio has an active office layout under design this week, our engineering team can also generate a complete, itemized factory BOQ within 24 hours to help you budget client pitches.

Best regards,

[Founder_Name / Commercial Director]
D'furn Modular Systems Pvt. Ltd. · Kheda Plant & Bodakdev Corporate Office
https://dfurn.in
```

---

### Sequence B: High-Deliverability 1-to-1 Corporate Cold Email

Sent directly from the Commercial Director's corporate email (`direct@dfurn.in`) to the Principal Architect's verified email. Plain-text only, zero spam-trigger keywords, full DPDP Act compliance with a 1-click opt-out.

#### Email 1: The Technical Value Drop (Day 1)
```text
Subject: AutoCAD & Revit blocks for your commercial layouts: [Studio_Name]

Dear Ar. [Architect_Last_Name],

I recently reviewed [Studio_Name]'s portfolio, particularly your workplace fit-out at [Recent_Commercial_Project_Name]. The detailing on the open-plan collaboration zones is exceptional.

I lead commercial projects at D'furn Modular Systems. We operate a 48,000 sq. ft. contract modular furniture plant in Kheda, engineered specifically for enterprise office fit-outs (German Homag edgebanding, CNC panel processing, and 750T mild steel press brake forming).

To support commercial architects during the concept and layout phase, we have compiled our complete 2026 modular workstation catalogue into ready-to-drop 2D AutoCAD (.dwg) blocks and 3D Revit (.rfa) families:

Direct download link: https://dfurn.in/specifiers/cad-library

Key assets included:
1. Linear benching clusters (L 1200 x B 600 mm) with spine raceway wire management
2. 120-degree collaborative desking with acoustic PET screen specifications
3. 4K seamless PBR texture swatches (laminate & powder-coat finishes) for photorealistic V-Ray / Enscape client renders

If your studio has an active floor plan in development, feel free to reply with a PDF or DWG layout. Our team will return a line-item factory BOQ with 3D elevations within 24 hours – zero cost, no obligation.

Warm regards,

[Director_Name]
Commercial Projects Director
Dfurn Modular Systems Pvt. Ltd.
Corporate Office: Bodakdev, Ahmedabad · Plant: Kheda, Gujarat
Phone: +91 98250 XXXXX · Web: https://dfurn.in

P.S. If you prefer not to receive technical CAD updates, simply reply "unsubscribe" and we will remove your address immediately.
```

#### Email 2: The 24-Hour BOQ Turnaround Offer (Day 5)
*Trigger: Sent 4 days later if no reply to Email 1.*
```text
Subject: Quick question regarding active workplace layouts at [Studio_Name]

Dear Ar. [Architect_Last_Name],

Following up briefly on my previous note.

We know that one of the biggest bottlenecks when pitching corporate clients is waiting days for local vendors to price furniture layouts.

To assist [Studio_Name] with ongoing project pitches in [City / GIFT City]:

If you have any active office floor plan currently in design, you can reply directly with the layout or upload it here:
https://dfurn.in/specifiers/cad-library#upload

Our production engineering team will provide:
1. An itemized, line-item component BOQ (workstations, cabin desks, storage, conference tables)
2. Exact technical cut-sheets and wire-management specs
3. Delivered within 24 hours at direct-from-plant factory pricing

Would it be helpful to review an example BOQ for a 50-workstation floor plate?

Best regards,

[Director_Name]
D'furn Modular Systems Pvt. Ltd.
Bodakdev, Ahmedabad · https://dfurn.in
```

---

### Sequence C: Conversational WhatsApp Business Workflow

*Trigger: When an architect or CAD drafter submits a layout or requests CAD blocks via the portal.*

#### Message 1: Instant Fulfillment & CAD Pack Access
```text
Hello Ar. [Architect_First_Name],

Thank you for requesting D'furn's Commercial Workstation CAD Library for [Studio_Name].

Here is your instant direct download link:
https://dfurn.in/specifiers/download/dfurn-cad-pack-2026.zip (42 MB)

Contents:
- 2D AutoCAD (.DWG) Linear & 120-Deg Workstations
- 3D Revit (.RFA) BIM Families with Wire Management
- 4K High-Res PBR Texture Maps (Laminates & Powder-Coating)

Need quick pricing for an active floor plan? Reply with your layout (PDF/DWG), and our Kheda plant engineers will return a complete factory BOQ within 24 hours.

Dfurn Modular Systems · Bodakdev, Ahmedabad
```

---

### Sequence D: Virtual Plant Showcase (Day 10 Nurture)

For architects evaluating manufacturing credentials, send an interactive 4K digital tour:
- **Title**: *"Inside D'furn: 48,000 Sq. Ft. Precision Modular Manufacturing in Kheda"*
- **Format**: Embedded 90-second 4K video showcase on `dfurn.in/factory-tour` highlighting:
  - German Homag CNC Beam Saw cutting 6 sheets simultaneously with 0.1mm tolerance.
  - Automatic heavy-duty edgebander applying 2mm seamless PUR edging.
  - 750-ton CNC press brake bending mild steel workstation legs and cable raceways.
  - Automated 7-tank powder-coating line applying 80-micron scratch-resistant epoxy finish.
- **Outcome**: Proves industrial capacity and completely eliminates any fear that D'furn is an unverified local carpenter shop.

---

## 10. Step-by-Step Technical Implementation Plan (Code & Configs)

### Directory Structure of the Specifier Engine

```
optimistic-carson/
├── docs/lead-generation/
│   └── 17-interior-designer-lead-engine-blueprint.md  <-- This master plan
├── scripts/
│   └── lead-engine/
│       ├── config.json                     <-- Micro-grid geographic coordinates & keywords
│       ├── run_gmaps_scraper.sh            <-- Shell script to execute gosom Docker container
│       ├── audit_studios.py                <-- crawl4ai + Gemini Flash extraction engine
│       ├── verify_deliverability.py        <-- check-if-email-exists CLI wrapper
│       ├── score_and_ingest.py             <-- 5D scoring engine & ERP webhook poster
│       └── requirements.txt                <-- Python dependencies (crawl4ai, pydantic, httpx)
├── src/
│   ├── app/
│   │   ├── (public)/
│   │   │   └── specifiers/
│   │   │       └── cad-library/
│   │   │           └── page.tsx            <-- Online CAD download & 24h BOQ dropzone
│   │   └── api/
│   │       └── leads/
│   │           └── webhook/
│   │               └── route.ts            <-- Dfurn ERP Next.js 16 Webhook Handler
│   └── lib/
│       └── lead-scoring.ts                 <-- Shared TypeScript scoring logic
```

### Complete Implementation Script: `scripts/lead-engine/score_and_ingest.py`

```python
#!/usr/bin/env python3
"""
D'furn Modular Systems - Lead Scoring & ERP Webhook Ingestion Engine
Takes audited studio dossiers, calculates the 5D Industrial Score,
assigns lead tiers, and posts qualified leads to POST /api/leads/webhook.
"""

import sys
import json
import httpx

ERP_WEBHOOK_URL = "http://localhost:3000/api/leads/webhook"

def calculate_5d_score(studio: dict) -> tuple[float, str]:
    """Calculates the composite 5D score (0-100) and assigns lead tier."""
    
    # 1. Commercial Fit (25%)
    fit_score = 0
    studio_type = studio.get("studio_type", "")
    if studio_type == "Commercial Workplace":
        fit_score = 100
    elif studio_type == "Turnkey Design-and-Build":
        fit_score = 85
    elif studio_type == "Mixed Commercial/Residential":
        fit_score = 60
    else:
        fit_score = 0 # Disqualification gate
        
    # 2. Scale & Workstation Volume (30%)
    scale_score = 0
    firm_scale = studio.get("estimated_firm_scale", "")
    if "Large" in firm_scale:
        scale_score = 100
    elif "Mid" in firm_scale:
        scale_score = 80
    elif "Boutique" in firm_scale:
        scale_score = 50
    else:
        scale_score = 30
        
    # 3. Specifier Authority (20%)
    auth_score = 0
    if studio.get("principal_architect_name") and studio.get("email_status") == "Ok":
        auth_score = 100
    elif studio.get("principal_architect_name"):
        auth_score = 75
    else:
        auth_score = 30
        
    # 4. Drawing Readiness & Pipeline (15%)
    readiness_score = 80 if studio.get("is_hiring_drafters") else 50
    
    # 5. Digital Responsiveness (10%)
    digital_score = 85 if studio.get("has_linkedin") else 50
    
    # Composite calculation
    composite = (
        (fit_score * 0.25) +
        (scale_score * 0.30) +
        (auth_score * 0.20) +
        (readiness_score * 0.15) +
        (digital_score * 0.10)
    )
    
    # Tier assignment
    if composite >= 85:
        tier = "A+"
    elif composite >= 70:
        tier = "A"
    elif composite >= 55:
        tier = "B"
    else:
        tier = "C"
        
    return round(composite, 1), tier

def ingest_to_erp(studio_data: dict, score: float, tier: str):
    """Submits the scored studio record to Dfurn ERP via Next.js Route Handler."""
    
    place_id = studio_data.get("place_id", "unknown")
    origin_key = f"scrape:gmaps:{place_id}"
    
    brief_summary = (
        f"{studio_data.get('title')} ({studio_data.get('city', 'Ahmedabad')}). "
        f"Principal: {studio_data.get('principal_architect_name', 'N/A')}. "
        f"Projects: {', '.join(studio_data.get('commercial_projects', [])[:2])}. "
        f"5D Score: {score}/100 (Tier {tier})."
    )
    
    payload = {
        "sourceCategory": "ARCHITECT",
        "sourceName": f"Maps Scraped: {studio_data.get('micro_grid', 'Ahmedabad')}",
        "originKey": origin_key,
        "propertyType": "Commercial Office",
        "stage": "New",
        "outcome": "Open",
        "brief": brief_summary,
        "estimatedBudget": 2000000.00 if tier == "A+" else 1200000.00,
        "origin": {
            "channel": "ARCHITECT",
            "subChannel": "GOOGLE_MAPS_SCRAPE",
            "googlePlaceId": place_id,
            "studioName": studio_data.get("title"),
            "principalArchitect": studio_data.get("principal_architect_name"),
            "principalLinkedIn": studio_data.get("linkedin_url"),
            "studioAddress": studio_data.get("address"),
            "phone": studio_data.get("phone"),
            "email": studio_data.get("email"),
            "compositeScore": score,
            "leadTier": tier,
            "commercialFit": studio_data.get("studio_type"),
            "preferredFinishes": studio_data.get("preferred_finishes", []),
            "currentDigitalTouchpoint": "TOUCH_1_LINKEDIN_ABM" if tier == "A+" else "TOUCH_1_EMAIL"
        }
    }
    
    try:
        response = httpx.post(ERP_WEBHOOK_URL, json=payload, timeout=10.0)
        print(f"[{tier}] Ingested {studio_data.get('title')}: Status {response.status_code}")
    except Exception as e:
        print(f"Failed to ingest {studio_data.get('title')}: {e}")

if __name__ == "__main__":
    print("D'furn Scoring & Ingestion Engine Ready.")
```

---

## 11. 30-Day Execution Roadmap & Daily Sprint Schedule

```
30-DAY ONLINE ENGINE LAUNCH SCHEDULE

PHASE 1: OPEN-SOURCE INFRASTRUCTURE SETUP (Days 1 to 7)
├── Day 1: Spin up local Docker container for gosom/google-maps-scraper.
├── Day 2: Test micro-grid queries for Bodakdev, SG Highway, and Sindhu Bhavan Road.
├── Day 3: Install crawl4ai with Playwright/Chromium dependencies in Python 3.11 virtualenv.
├── Day 4: Configure Gemini 1.5 Flash API credentials for extraction schemas.
├── Day 5: Install check-if-email-exists CLI tool and test SMTP handshake against test domains.
├── Day 6: Build Python orchestration pipeline linking discovery, audit, and verification.
└── Day 7: Execute end-to-end dry run on 10 test studios in Ahmedabad.

PHASE 2: DFURN ERP INTEGRATION & WEBHOOK HANDLER (Days 8 to 14)
├── Day 8: Implement POST /api/leads/webhook in Next.js 16 App Router (optimistic-carson).
├── Day 9: Enforce Prisma schema unique originKey constraint for zero duplicates.
├── Day 10: Validate Enquiry stage ('New', 'Contacted', 'Qualified', 'Quoted', 'Won', 'Lost') transitions.
├── Day 11: Add origin JSON schema validation in TypeScript with Zod.
├── Day 12: Configure automated territory assignment (Ahmedabad West vs. Gandhinagar/GIFT City).
├── Day 13: Test webhook latency and ensure < 200ms ingestion response time.
└── Day 14: Review lead dashboard UI in Dfurn ERP to verify tier badges and score pills.

PHASE 3: ONLINE SPECIFIER PORTAL & DIGITAL ASSETS (Days 15 to 21)
├── Day 15: Package standard D'furn 2D AutoCAD (.dwg) workstation blocks (Linear 4/6-pod, 120-degree).
├── Day 16: Package 3D Autodesk Revit (.rfa) BIM families with wire management details.
├── Day 17: Export 4K high-res seamless PBR texture swatches (Laminates + RAL powder-coating).
├── Day 18: Build Next.js landing page: dfurn.in/specifiers/cad-library with instant .zip download.
├── Day 19: Build the 24-Hour BOQ Upload Dropzone component with file upload handling.
├── Day 20: Connect dropzone submissions to auto-advance ERP stage to 'Qualified'.
└── Day 21: Verify mobile and desktop responsiveness, SEO meta tags, and sub-second load times.

PHASE 4: 100-STUDIO LIVE PILOT & CONVERSION EXECUTION (Days 22 to 30)
├── Day 22: Execute gosom scraper on Bodakdev & Sindhu Bhavan Road (Harvest 120 raw listings).
├── Day 23: Run crawl4ai cognitive audit (Filter out 45 residential decorators -> 75 commercial studios).
├── Day 24: Run check-if-email-exists (Validate 65 deliverable corporate email addresses).
├── Day 25: Score leads and post 65 qualified studios to Dfurn ERP via webhook.
├── Day 26: Dispatch Sequence A (1-to-1 LinkedIn ABM to 20 Tier A+ Principal Architects).
├── Day 27: Dispatch Sequence B (Email 1 with CAD Library access to all 65 verified architects).
├── Day 28: Monitor CAD Library downloads and dropzone uploads in real time.
├── Day 29: Dispatch Sequence B (Email 2 - 24-Hour BOQ Turnaround offer to engaged studios).
└── Day 30: Commercial Director conducts first 5 project review calls with active specifiers.
```

---

## 12. Financial Modeling, Conversion Metrics & Return on Investment

### 100-Studio Online Pilot Funnel Projections

*Pilot Scope: 120 raw architectural studios scraped across Bodakdev, SG Highway, Sindhu Bhavan Road, and GIFT City.*

| Funnel Stage | Conversion Rate | Volume Metric | Status in Dfurn ERP |
| :--- | :--- | :--- | :--- |
| **Raw Scraped Listings** | 100% | 120 Studios | Discovery Queue |
| **Commercial Fit Passed (crawl4ai)** | 62.5% | **75 Commercial Studios** | Filtered (45 Residential Discarded) |
| **Deliverable Corporate Email Verified** | 86.6% | **65 Verified Studios** | stage: `New`, outcome: `Open` |
| **CAD Library Visited / Downloaded** | 35% of verified | **23 Engaged Studios** | stage: `Contacted` |
| **24-Hour BOQ Layouts Uploaded / Sent** | 43% of engaged | **10 Active Layouts Received** | stage: `Qualified` |
| **Formal Factory BOQ Quotations Delivered** | 100% of layouts | **10 Commercial Projects Quoted** | stage: `Quoted` |
| **Closed Turnkey Manufacturing Contracts** | 20% to 30% of quoted | **2 to 3 Closed Factory Orders** | stage: `Won`, outcome: `Won` |
| **Average Project Value** | ₹12L to ₹25L per contract | **₹24 Lakhs to ₹60 Lakhs GMV** | First 60 Days |

### Engine Cost vs. Value Comparison

```
100% ONLINE ENGINE COST STRUCTURE

Software Licenses:
├── gosom/google-maps-scraper: ₹0 (Free Open-Source Go tool)
├── unclecode/crawl4ai:         ₹0 (Free Open-Source Python framework)
├── check-if-email-exists:     ₹0 (Free Open-Source Rust CLI)
├── Gemini 1.5 Flash API:      < ₹50 (Pennies for 100 studio DOM summaries)
└── Dfurn ERP Hosting:         ₹0 (Existing Next.js on Supabase infrastructure)

Physical Expenses:
├── Physical Finish Cards:     ₹0 (Explicitly eliminated per mandate)
├── Sample Wood Chips / Boxes: ₹0 (Replaced by 4K PBR digital textures)
└── Courier / Speed Post:      ₹0 (Eliminated)

TOTAL OUT-OF-POCKET CASH REQUIRED: < ₹50 (< $1 USD)
PROJECTED FACTORY REVENUE WON:     ₹24,00,000 to ₹60,00,000
RETURN ON CAPITAL (ROI):           Infinite (Pure sweat equity & open-source engineering)
```

---

## 13. Summary of Operational Guardrails

2. **100% Online Compliance**: No physical items are printed, manufactured, or couriered. All value delivery happens via digital assets (AutoCAD DWG, Revit RFA, PBR textures, 24h BOQ turnaround, 4K virtual plant video).
3. **DPDP Act & TRAI Compliance**: Every cold email includes a mandatory 1-click unsubscribe option. No automated cold phone calls or non-consensual WhatsApp spam are ever triggered.
4. **Idempotency Guard**: Dfurn ERP uses `originKey` to guarantee that recurring weekly scrapes never duplicate lead records.
5. **Architect-First Tone**: All outreach is framed around solving drafting bottlenecks and providing rapid factory-direct pricing, never generic sales pitches.
