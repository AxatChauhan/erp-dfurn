# Comprehensive Lead Qualification Attributes Specification for D'furn

**System**: Dfurn Modular Systems Website (`dfurn.in`) & ERP Lead Engine (`optimistic-carson`)  
**Purpose**: Complete architectural definition of all physical, architectural, commercial, and behavioral attributes required to score, validate, and convert leads.  
**Design Mandate Compliance**: Next.js 16 / React 19 · Active State Black (`#000000`) · Orange (`#FF7700`) Primary CTAs · `L B H mm` Dimensions · Stepped Milestone Wizards · Short Choices as Pill Toggles  

---

## 1. Why Furniture Manufacturing Demands Unique Qualification Attributes

Standard B2B SaaS qualification attributes (such as "cloud tech stack" or "software user seats") are completely useless for Dfurn Modular Systems. 

A contract furniture manufacturer requires **Spatial, Technical, Structural, Project Lifecycle, and Procurement attributes**. A lead is not simply "interested"; they have a physical space, an architectural floor plate, specific material understructures, a construction site handover date, and a contractor-client hierarchy.

```
THE 8 ATTRIBUTE CLUSTERS FOR D'FURN LEAD QUALIFICATION

1. SPATIAL & SCALE ATTRIBUTES         ──► Floor area, workstation count, cabins, typologies
2. TECHNICAL MATERIAL ATTRIBUTES      ──► Steel gauge, board core, laminate brand, edge-banding
3. SITE READINESS & LIFECYCLE        ──► Bare shell, flooring done, MEP stage, handover date
4. COMMERCIAL & BUDGET ATTRIBUTES     ──► Budget slabs (₹), payment terms, GST registered
5. STAKEHOLDER & AUTHORITY           ──► Architect, Facilities Head, PMC, General Contractor
6. LOGISTICS & DELIVERY FEASIBILITY   ──► Distance from Kheda, freight lift, unloading access
7. VERIFICATION & CONTACT HYGIENE     ──► WhatsApp OTP, business domain, DND scrub, GSTIN
8. BEHAVIORAL ENGAGEMENT & VELOCITY   ──► Drawing readiness (CAD/BOQ), factory tour visit
```

---

## 2. Master Attribute Taxonomy: 42 Qualification Fields

Every attribute is defined below with its:
- **Field Name & Key**: Identifier for the database and API payloads.
- **Data Type**: String, Integer, Float, Boolean, or Enum.
- **UI Control**: Pill Toggle (`pillToggle`), Stepper, Slider, Text Input, or File Upload.
- **Scoring Weight**: Contribution to the 100-point composite qualification score.
- **Implementation Layer**: Customer-Facing Website (`dfurn.in`) vs. Internal ERP Wizard (`optimistic-carson`).

---

### CLUSTER 1: Spatial & Scale Attributes (Weight: 25%)

| # | Attribute Name | Field Key | Data Type | UI Control (ERP & Web) | Value Options & Scoring Impact | Layer |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Workstation Seat Count** | `workstationCount` | `Integer` | Number Stepper / Pill Slabs | `< 10` (0 pts · Retail) · `10-24` (10 pts) · `25-49` (20 pts) · `50-99` (30 pts) · `100+` (35 pts · Hot) | Both |
| **2** | **Carpet Area** | `carpetAreaSqFt` | `Integer` | Numeric Input (Sq. Ft.) | `< 1,500 sq ft` (5 pts) · `1,500-5,000` (15 pts) · `5,000-15,000` (25 pts) · `15,000+` (30 pts) | Both |
| **3** | **Executive Cabins** | `cabinCount` | `Integer` | Number Stepper | Number of manager / director cabin setups (High margin: +5 pts per cabin up to 15 pts) | Both |
| **4** | **Conference / Meeting Rooms** | `conferenceRoomCount` | `Integer` | Number Stepper | Number of 8–20 seater boardroom tables needed (+10 pts) | Internal |
| **5** | **Storage & Filing Scope** | `storageScope` | `Enum` | Pill Toggle (`pillToggle`) | `None` · `Pedestals Only` · `Lateral Steel Credenzas` · `Mobile Compactors` (+15 pts) | Both |
| **6** | **Institutional Desk Units** | `studentDeskCount` | `Integer` | Numeric Input | Classroom dual bench-desk sets: `50-200` (15 pts) · `200-500` (25 pts) · `500+` (35 pts) | Both |
| **7** | **Hotel Guestroom Keys** | `hotelRoomCount` | `Integer` | Numeric Input | Hotel bedroom sets: `20-40` (15 pts) · `40-80` (25 pts) · `80+` (35 pts) | Both |

---

### CLUSTER 2: Technical Material & Engineering Specifications (Weight: 15%)

| # | Attribute Name | Field Key | Data Type | UI Control | Value Options & Scoring Impact | Layer |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **8** | **Understructure Type** | `understructureType` | `Enum` | Pill Toggle | `CRCA Mild Steel Powder Coated` (Standard D'furn match: 15 pts) · `Cast Aluminium` · `Full Wooden Panel Base` | Both |
| **9** | **Board Core Material** | `boardCoreType` | `Enum` | Pill Toggle | `Prelam Particle Board (Grade II)` · `Prelam MDF (Exterior Grade)` · `Commercial Plywood` · `BWP Marine Ply` | Both |
| **10** | **Laminate Brand & Thickness** | `laminateSpec` | `String` | Searchable Combobox | `Merino 1mm` · `Greenlam 1mm` · `Century 1mm` · `Royal Touché` · `Factory Standard Prelam` | Internal |
| **11** | **Edge-Banding Specification** | `edgeBandingSpec` | `Enum` | Pill Toggle | `0.8mm Standard` · `2mm Heavy-Duty PVC (D'furn Standard: 10 pts)` · `Post-Formed Half Round` | Internal |
| **12** | **Acoustic Screen / Tile** | `screenPartitionType` | `Enum` | Pill Toggle | `Frameless Fabric Pin-up` · `Aluminium Frame Fabric Tile` · `Magnetic Markerboard` · `Sandwich Glass` | Both |
| **13** | **Hardware Standard** | `hardwareBrand` | `Enum` | Pill Toggle | `Hettich / Hafele (Premium)` · `Ebco / Ozone (Commercial Standard)` · `Local Standard` | Internal |
| **14** | **BIFMA / Load Compliance** | `complianceRequired` | `Boolean` | Pill Toggle | `Yes (BIFMA X5.5 Required: +10 pts)` · `No (Commercial Standard)` | Internal |

---

### CLUSTER 3: Site Readiness & Project Lifecycle Phase (Weight: 15%)

| # | Attribute Name | Field Key | Data Type | UI Control | Value Options & Scoring Impact | Layer |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **15** | **Current Site Status** | `siteStatus` | `Enum` | Horizontal Pill Toggle | `Bare Shell / RCC` (10 pts) · `Civil & MEP Rough-in` (20 pts) · `Flooring Complete` (30 pts · Urgent) · `Ready for Furniture Handover` (35 pts · Immediate) | Both |
| **16** | **Target Delivery Date** | `targetDeliveryDate` | `Date` | Datepicker | `< 3 Weeks` (25 pts · D'furn 21-day sweet spot) · `1 Month` (20 pts) · `2-3 Months` (15 pts) · `> 3 Months` (5 pts) | Both |
| **17** | **Drawing / BOQ Maturity** | `drawingMaturity` | `Enum` | Pill Toggle | `Final 2D AutoCAD (.dwg) Ready` (30 pts · Hot) · `Architect Concept PDF` (20 pts) · `Rough Hand Sketch` (10 pts) · `No Drawings Yet` (5 pts) | Both |
| **18** | **Site Unloading Access** | `siteAccess` | `Enum` | Pill Toggle | `Ground Floor Dedicated Dock` · `Freight Service Elevator Available` · `Manual Stair Carry Only` (Flag for installation labor cost) | Internal |
| **19** | **Site Power & Lighting** | `sitePowerAvailable` | `Boolean` | Pill Toggle | `Yes (Ready for installation crews)` · `Temporary DG only` · `No Power Yet` | Internal |

---

### CLUSTER 4: Commercial & Budget Attributes (Weight: 20%)

| # | Attribute Name | Field Key | Data Type | UI Control | Value Options & Scoring Impact | Layer |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **20** | **Estimated Budget Bracket** | `budgetBracket` | `Enum` | Horizontal Pill Toggle | `< ₹2 Lakhs` (0 pts · Retail) · `₹2L - ₹5L` (10 pts) · `₹5L - ₹15L` (20 pts) · `₹15L - ₹50L` (30 pts · Sweet Spot) · `> ₹50 Lakhs` (35 pts · Enterprise) | Both |
| **21** | **Procurement Model** | `procurementModel` | `Enum` | Pill Toggle | `Direct Corporate Purchase` (High margin) · `Turnkey General Contractor` · `Architect Specification Tender` · `Dealer Wholesale` | Both |
| **22** | **Payment Term Acceptance** | `paymentTermsAgreed` | `Enum` | Pill Toggle | `50% Advance / 40% Dispatch / 10% Handover (D'furn Standard: 15 pts)` · `PDC on Dispatch` · `60-Day Credit (Flag for Credit Committee: 0 pts)` | Internal |
| **23** | **GST Registration Status** | `hasGstin` | `Boolean` | Pill Toggle | `Yes (Corporate B2B with valid GSTIN: +10 pts)` · `No (Unregistered / Retail)` | Both |
| **24** | **Pricing Sensitivity** | `pricingSensitivity` | `Enum` | Pill Toggle | `Quality & Speed First (Low sensitivity: +10 pts)` · `Balanced` · `L1 Price War / Lowest Bidder (-10 pts)` | Internal |

---

### CLUSTER 5: Stakeholder Hierarchy & Decision Authority (Weight: 15%)

| # | Attribute Name | Field Key | Data Type | UI Control | Value Options & Scoring Impact | Layer |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **25** | **Buyer Role Persona** | `buyerRole` | `Enum` | Horizontal Pill Toggle | `Company Founder / Managing Director` (25 pts) · `Facilities / Admin Director` (20 pts) · `Principal Architect / PMC` (25 pts) · `Procurement Manager` (15 pts) · `Junior Assistant / Student` (0 pts) | Both |
| **26** | **Decision-Making Unit** | `decisionStructure` | `Enum` | Pill Toggle | `Single Decision-Maker (Fast close: +10 pts)` · `Partnership Alignment (2-3 partners)` · `Corporate Board / Tender Committee (Long cycle)` | Internal |
| **27** | **Architect Firm Name** | `architectFirmName` | `String` | Autocomplete Combobox | If associated with verified commercial design studio in Gujarat: +15 pts | Both |
| **28** | **Specifier Margin Model** | `tradeMarginModel` | `Enum` | Pill Toggle | `Direct Discount to Client` · `Architect Specification Margin (8-12%)` · `Turnkey Lump-sum` | Internal |

---

### CLUSTER 6: Geographic & Logistics Feasibility (Weight: 5%)

| # | Attribute Name | Field Key | Data Type | UI Control | Value Options & Scoring Impact | Layer |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **29** | **Project Site City** | `projectCity` | `Enum` | Searchable Combobox | `Ahmedabad` (20 pts) · `GIFT City / Gandhinagar` (20 pts) · `Vadodara` (15 pts) · `Surat` (15 pts) · `Rest of Gujarat` (10 pts) · `Inter-State` (5 pts) | Both |
| **30** | **Plant Distance Radius** | `plantDistanceKm` | `Integer` | Computed | `< 50 km from Kheda Plant` (10 pts) · `50-150 km` (8 pts) · `150-350 km` (5 pts) · `> 350 km` (2 pts) | Internal |
| **31** | **Installation Team Requirement**| `installationRequired` | `Boolean` | Pill Toggle | `Factory Installation Technicians Required (+5 pts)` · `Supply Only / Flat-pack` | Both |

---

### CLUSTER 7: Verification & Contact Data Hygiene (Weight: 5%)

| # | Attribute Name | Field Key | Data Type | UI Control | Value Options & Scoring Impact | Layer |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **32** | **10-Digit Mobile Format** | `phone` | `String` | Regex Masked Input | Indian mobile format validated (`+91 [6-9]XXXXXXXXX`). Verified = +5 pts | Both |
| **33** | **WhatsApp Active Status** | `isWhatsappVerified` | `Boolean` | Automated Ping | Verified WhatsApp account = +10 pts (Ensures 90-second brochure delivery works) | Both |
| **34** | **Corporate Email Domain** | `isCorporateEmail` | `Boolean` | Regex Evaluator | Corporate domain (`@company.com`) = +10 pts · Generic (`@gmail.com` / `@yahoo.com`) = 0 pts | Both |
| **35** | **GSTIN Validation** | `gstinVerified` | `Boolean` | GST Portal API Check | Valid active 15-digit GSTIN matching company name = +15 pts | Internal |
| **36** | **DND / NDNC Registry Status** | `dndStatus` | `Enum` | Internal Check | `NOT_ON_DND (Safe to call)` · `ON_DND (Restricted to WhatsApp opt-in & physical post)` | Internal |

---

### CLUSTER 8: Behavioral Intent & Velocity Signals (Computed Dynamically)

| # | Attribute Name | Field Key | Data Type | UI Control | Value Options & Scoring Impact | Layer |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **37** | **Response Latency** | `responseLatencyMins` | `Integer` | System Timestamp | Lead answered initial call in `< 15 mins` (+15 pts) · `< 2 hours` (+5 pts) · `Unreachable (-15 pts)` | Internal |
| **38** | **CAD / Floor Plan Uploaded** | `hasUploadedDrawing` | `Boolean` | Computed Flag | Uploaded `.dwg` or `.pdf` layout plan = +25 pts (Massive purchase intent) | Both |
| **39** | **Physical Specifier Kit Request**| `requestedSampleKit` | `Boolean` | Pill Toggle | Architect requested physical material finish box = +20 pts | Both |
| **40** | **Factory Tour Willingness** | `factoryTourWillingness`| `Enum` | Pill Toggle | `Confirmed Visit to Kheda (+25 pts)` · `Open to Visit (+10 pts)` · `Not Interested` | Internal |
| **41** | **Digital Lookbook Engagement** | `catalogDownloaded` | `Boolean` | GTM Event Trigger | Downloaded 2026 Commercial Workspace Lookbook = +10 pts | Web |
| **42** | **Re-engagement Frequency** | `touchCount` | `Integer` | System Counter | Number of inbound website visits or WhatsApp messages within 14 days | Internal |

---

## 3. How These Attributes Appear on the Customer Website (`dfurn.in`)

To maximize conversion without scaring visitors away with a 40-field form, `dfurn.in` implements **Progressive Profiling across 3 Micro-Commitment Steps**:

```
CUSTOMER-FACING PROGRESSIVE PROFILING FLOW (dfurn.in)

MILESTONE 1: Rapid Requirement Match (4 Clicks · 15 Seconds)
┌────────────────────────────────────────────────────────────────────────┐
│ Project Type:                                                          │
│ [ Commercial Office ] [ School / College ] [ Hotel ] [ Hospital ]      │
│  (Black = Selected Pill Toggle · Light gray = Inactive)                │
│                                                                        │
│ Estimated Workstation Seats:                                           │
│ [ 10-25 Seats ] [ 25-50 Seats ] [ 50-100 Seats ] [ 100+ Seats ]        │
│                                                                        │
│ Project Location / City:                                               │
│ [ Ahmedabad ] [ GIFT City / Gandhinagar ] [ Vadodara ] [ Surat ] [Other]│
│                                                                        │
│ [ Continue to 24h Estimate > ] (Orange #FF7700 Button)                 │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
MILESTONE 2: Drawing & Scope Upload (Optional High-Ticket Gate)
┌────────────────────────────────────────────────────────────────────────┐
│ Do you have an AutoCAD floor plan or BOQ list ready?                   │
│ [ Yes, Upload Drawings ]               [ No, Need Free 3D Layout ]     │
│                                                                        │
│ [ Drag & Drop .DWG / .PDF / .XLSX ] (Max 25MB)                         │
│                                                                        │
│ Current Site Status:                                                   │
│ [ Bare Shell ] [ MEP / Flooring Done ] [ Urgent: Furniture Stage ]     │
│                                                                        │
│ [ Continue > ] (Orange #FF7700 Button)                                 │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
MILESTONE 3: Verification & Delivery Coordination
┌────────────────────────────────────────────────────────────────────────┐
│ Full Name & Organization: [ Rajesh Patel · Patel Techworks           ] │
│ Direct WhatsApp Mobile:   [ +91 98250 12345                          ] │
│ Corporate Work Email:     [ rajesh@pateltech.in                      ] │
│                                                                        │
│ [ ] I consent to D'furn delivering my 2026 Lookbook & BOQ Quote via    │
│     WhatsApp and Email as per DPDP Privacy Policy.                     │
│                                                                        │
│ [ Get Factory Direct BOQ Quote in 24 Hours ] (Orange #FF7700 CTA)      │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 4. How Attributes Appear in the Internal Dfurn ERP Wizard (`optimistic-carson`)

Inside the ERP (`/enquiries` and mobile `/app/enquiries`), Sales Engineers use a **4-Milestone Modal Wizard** to qualify inquiries during telephone discovery:

```
┌────────────────────────────────────────────────────────────────────────┐
│ ERP LEAD DISCOVERY WIZARD (optimistic-carson)                          │
│                                                                        │
│ Milestone 1: Stakeholder Discovery                                    │
│ • Client: DF/C/B2B/00142 · Patel Techworks                             │
│ • Contact Role: [ Founder ] [ Facilities Head ] [ Architect ] [ PMC ]  │
│ • GSTIN Verified: [ Yes: 24AAACP1234F1Z5 ]                             │
│                                                                        │
│ Milestone 2: Technical Scope & Dimensions                              │
│ • Workstations: 85 Seats · Dimensions: [ L 1400 × B 700 × H 750 mm ]   │
│ • Understructure: [ Mild Steel Powder Coated (Matte Black) ]           │
│ • Board: [ 25mm Prelam MDF ] · Edge-Banding: [ 2mm PVC ]               │
│                                                                        │
│ Milestone 3: Commercial & Site Readiness                               │
│ • Site Status: [ Flooring Complete · Ready in 3 Weeks ]                │
│ • Budget Bracket: [ ₹15L - ₹25L ] · Payment Terms: [ 50/40/10 Agreed ] │
│ • Drawing Attached: [ 5th_Floor_Layout.dwg Verified ]                  │
│                                                                        │
│ Milestone 4: Industrial Score & Routing                                │
│ • Computed Industrial Score: [ 88 / 100 · Tier A+ Hot Lead ]           │
│ • Assigned Engineer: Vikram Sharma (Territory: Ahmedabad/GIFT)         │
│                                                                        │
│ [ Save Qualified Enquiry ] (Orange #FF7700 · Screen Blocking Mutation) │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 5. The Mathematical Scoring Formula

The portal calculates the composite **Industrial Qualification Score (0 to 100)** using this weighted formula:

$$\text{Composite Score} = (S_1 \times 0.25) + (S_2 \times 0.15) + (S_3 \times 0.15) + (S_4 \times 0.20) + (S_5 \times 0.15) + (S_6 \times 0.05) + (S_7 \times 0.05)$$

Where:
- $S_1$ = Spatial & Workstation Scale Score (0 to 100)
- $S_2$ = Technical Material & Understructure Match Score (0 to 100)
- $S_3$ = Site Readiness & Delivery Urgency Score (0 to 100)
- $S_4$ = Commercial Budget & Payment Terms Score (0 to 100)
- $S_5$ = Stakeholder Authority & Architect Specification Score (0 to 100)
- $S_6$ = Geographic Plant Proximity Score (0 to 100)
- $S_7$ = Verification & Data Hygiene Score (0 to 100)

### Automatic Disqualification Gates (Instant "Lost" or "Retail Referral")
A lead is **automatically disqualified** from factory engineering queues if any of the following triggers occur:
1. **Quantity Gate**: Workstation seats `< 10` and property type is residential (Auto-routed to retail dealer network).
2. **Payment Term Rejection**: Buyer insists on 90-day post-dated credit without corporate bank guarantee.
3. **Spec Disconnect**: Buyer demands on-site solid teak hand-carved carpentry (Not a modular factory fit).
4. **Unreachable Contact**: 3 consecutive call attempts with zero answer and invalid WhatsApp number over 48 hours.

---

## 6. Implementation Code: Prisma Schema Integration

These attributes can be stored cleanly in the current `prisma/schema.prisma` without breaking existing database tables by utilizing the structured `origin` JSON column and adding indexing on core commercial keys:

```prisma
// Adding typed attribute fields to the existing Enquiry model in optimistic-carson
model Enquiry {
  // Existing fields remain unchanged
  id               String        @id @default(uuid())
  enquiryNumber    String        @unique
  clientId         String
  client           Client        @relation(fields: [clientId], references: [id])
  stage            String        @default("New") // New -> Qualified -> Quoted -> Converted
  outcome          String        @default("Open")
  
  // Specific Qualification Attribute Columns
  workstationCount Int?          // Number of seats (e.g. 85)
  carpetAreaSqFt   Int?          // Area in sq ft (e.g. 6500)
  siteStatus       String?       // 'Bare Shell', 'Flooring Done', 'Immediate Handover'
  drawingMaturity  String?       // 'DWG_READY', 'PDF_CONCEPT', 'ROUGH_SKETCH', 'NONE'
  buyerRole        String?       // 'Founder', 'Facilities_Director', 'Principal_Architect'
  leadTier         String?       @default("D") // 'A+', 'A', 'B', 'C', 'D'
  industrialScore  Int?          @default(0)   // 0 to 100 composite score
  
  // Rich Technical Scope & Attribution stored in origin JSON
  origin           Json?         // Full attribute payload with all 42 specifications
  originKey        String?       @unique // lower(channel:subChannel:extId)
}
```

---

*This specification provides the foundation for the upcoming front-end form overhaul on `dfurn.in` and the qualification stepper in Dfurn ERP.*
