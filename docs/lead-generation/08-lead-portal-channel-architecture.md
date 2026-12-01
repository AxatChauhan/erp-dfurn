# D'furn Lead Generation Portal: Complete Channel & Sub-Channel Architecture Specification

**System**: Dfurn Modular Systems ERP (`optimistic-carson`)  
**Target Module**: Lead Intake, Ingestion Engine & Enquiries Management (`/enquiries` and mobile `/app/enquiries`)  
**Design Mandate Compliance**: Active State Black (`#000000`) · Orange (`#FF7700`) Primary CTAs · Tri-State Statuses · Dual-Axis Funnel (`stage` & `outcome`)  

---

## 1. Executive Taxonomy: 8 Master Channels & 36 Sub-Channels

To build an enterprise-grade lead intake and attribution system for Dfurn Modular Systems, every incoming inquiry must be classified into an atomic **Channel (`sourceCategory`)** and **Sub-Channel (`sourceName`)** hierarchy.

```
D'FURN LEAD GENERATION PORTAL: CHANNEL & SUB-CHANNEL TAXONOMY

├── 1. INBOUND_DIGITAL (Direct Web & Organic Assets)
│   ├── WEB_COMMERCIAL_FORM          · Commercial Workspace Landing Page Form
│   ├── WEB_BOQ_UPLOAD               · "Submit Floor Plan / BOQ" CAD Uploader
│   ├── WEB_COST_CALCULATOR          · Commercial Office Fit-Out Budget Calculator
│   ├── WEB_LEAD_MAGNET              · Gated Specifier Lookbook / Whitepaper
│   ├── WEB_WHATSAPP_WIDGET          · Floating WhatsApp Click-to-Chat on Website
│   ├── WEB_CLICK_TO_CALL            · Floating / Header Direct Phone Call
│   ├── SEO_ORGANIC_LOCAL            · Organic Search: City Landing Pages (Ahmedabad/GIFT City)
│   └── GOOGLE_BUSINESS_PROFILE      · Google Maps / GBP Direct Call & Message
│
├── 2. PAID_PERFORMANCE (PPC & Paid Social Ads)
│   ├── GOOGLE_SEARCH_ADS            · High-Intent Commercial Search Ads
│   ├── GOOGLE_PMAX_ADS              · Performance Max / Local Inventory Ads
│   ├── GOOGLE_DISPLAY_RETARGETING   · Remarketing Banners (Website Visitors)
│   ├── META_LEAD_FORMS              · Instagram / Facebook Native Lead Gen Forms
│   ├── META_CLICK_TO_WHATSAPP       · Instagram / Facebook CTWA Conversational Ads
│   └── LINKEDIN_SPONSORED_LEAD      · LinkedIn InMail / Lead Gen (Facilities & Admin Heads)
│
├── 3. B2B_MARKETPLACES (Aggregators & Industrial Directories)
│   ├── INDIAMART_BUY_LEAD           · IndiaMART Push API / Match Buy Leads
│   ├── INDIAMART_DIRECT_INQUIRY     · IndiaMART Catalog Direct Inquiry / Call Forward
│   ├── TRADEINDIA_INQUIRY           · TradeIndia Verified Buyer Leads
│   ├── JUSTDIAL_COMMERCIAL          · Justdial Telephony / SMS Lead Forward
│   └── EXPORTERS_INDIA              · Export & Overseas Buyer RFQs (Hospitality)
│
├── 4. ARCHITECT_TRADE (Trade Ecosystem & Specifier Network)
│   ├── ARCHITECT_STUDIO_DIRECT      · Registered Architecture Firm Client BOQ
│   ├── INTERIOR_DESIGNER_DIRECT     · Freelance Commercial Interior Designer
│   ├── PMC_FIRM_TENDER              · Project Management Consultancy (PMC) Sourcing
│   ├── TURNKEY_CONTRACTOR           · Design & Build / General Fit-out Contractor
│   └── SPECIFIER_BOX_QR             · QR Code Scan from Physical Specifier Finish Box
│
├── 5. INSTITUTIONAL_TENDERS (Government, PSU & Institutional Portals)
│   ├── GEM_DIRECT_PURCHASE          · GeM Portal Direct L1 Purchase (< ₹5 Lakhs)
│   ├── GEM_CUSTOM_BID               · GeM Portal Custom Bid / Reverse Auction
│   ├── NPROCURE_GUJARAT             · Gujarat State e-Procurement Portal Tenders
│   ├── CPPP_CENTRAL_TENDER          · Central Public Procurement Portal (CPPP) Bids
│   └── PRIVATE_INSTITUTIONAL_RFQ    · School Trust / University / Hospital Board RFQs
│
├── 6. REAL_ESTATE_PIPELINE (Construction & Commercial Leasing)
│   ├── GUJRERA_PROJECT_TRACKER      · Newly Handed-Over / OC Commercial Towers
│   ├── CREDAI_BUILDER_LEAD          · Commercial Developer Warm Introduction
│   ├── LEASING_BROKER_REFERRAL      · Commercial Real Estate Broker (JLL, CBRE, Colliers, Local)
│   └── COWORKING_OPERATOR           · Co-working Expansion / Managed Office RFP
│
├── 7. OUTBOUND_ABM (Account-Based Marketing & Direct Field Sales)
│   ├── LINKEDIN_OUTBOUND_COLD       · Targeted B2B Outreach to Facilities Directors
│   ├── INDUSTRIAL_PARK_CANVASSING   · Direct Field Visits (Sanand, Changodar, Vatva, Kheda)
│   ├── EXHIBITION_BADGE_SCAN        · Trade Expo Leads (ACETECH, FOAID, Index Plus)
│   ├── EXPERIENCE_CENTER_WALKIN     · 807 Akshar Square Bodakdev Showroom Walk-in
│   └── FACTORY_TOUR_VIP             · Kheda Plant Direct Invitation Consultation
│
└── 8. REFERRAL_DEALER (Repeat Clients, Referrals & Regional Distributors)
    ├── CLIENT_REPEAT_ORDER          · Existing Client Additional Phase / Expansion
    ├── CLIENT_PEER_REFERRAL         · Corporate Tenant Introduction
    ├── REGIONAL_DEALER_WHOLESALE    · Tier-2/3 Gujarat Dealer Bulk Procurement
    └── VENDOR_PARTNER_LEAD          · Raw Material Partner Tip-off (Merino, Hettich, Hafele)
```

---

## 2. Deep-Dive Specification by Channel & Sub-Channel

Every sub-channel is specified with its:
1. **Canonical Schema Keys**: Exact values stored in `sourceCategory`, `sourceName`, and `origin.channel`.
2. **Ingestion Mode**: Automated Webhook, Push API, Scraping Poller, Manual Milestone Wizard, or CSV Batch.
3. **Idempotency Formula (`originKey`)**: Prevents duplicate lead creation when customers submit twice or platforms re-send webhooks.
4. **Data Extraction & Metadata Payload**: Specific parameters extracted and stored in `origin.payload`.
5. **Auto-Scoring & Qualification**: Default CHANCE score adjustment and qualification rules.
6. **Response SLA & First-Touch Action**: Automated WhatsApp, SMS, email, and human call deadlines.
7. **Routing & Assignment Logic**: Automatic salesperson allocation.

---

### CHANNEL 1: INBOUND DIGITAL (Direct Web & Organic Assets)

#### 1.1 Web Commercial Form (`WEB_COMMERCIAL_FORM`)
* **Category / Name**: `sourceCategory: "WEBSITE"` · `sourceName: "Commercial Workspace Form"`
* **Ingestion Mode**: Automated Serverless Webhook (`POST /api/leads/webhook`).
* **Idempotency Key**: `originKey: website:form:<email_or_phone>:<date_YYYYMMDD>` (allows same client to inquire on different days for different projects, but blocks duplicate clicks on the same day).
* **Metadata Payload (`origin.payload`)**:
  ```json
  {
    "channel": "WEBSITE",
    "subChannel": "WEB_COMMERCIAL_FORM",
    "pageUrl": "https://dfurn.in/commercial/workspaces",
    "workstationCount": 85,
    "propertyType": "Commercial Office",
    "utm_source": "google",
    "utm_medium": "cpc",
    "utm_campaign": "search_workstations_ahmedabad",
    "utm_term": "modular office furniture manufacturer ahmedabad",
    "gclid": "Cj0KCQjwmv8vBhDOARIsAJ61vgG..."
  }
  ```
* **Auto-Scoring**: Base Score = 55 points. If `workstationCount >= 50`, add +20 points (Total: 75 points · Hot Lead).
* **Response SLA**: < 15 minutes during working hours (9:30 AM to 6:30 PM).
* **First-Touch Action**: Instant automated WhatsApp greeting with 2026 Lookbook PDF + SMS confirmation + Sales rep mobile alert.
* **Routing**: Territory Sales Rep based on `client.city` (Ahmedabad, GIFT City, Surat, Vadodara).

#### 1.2 Web BOQ & CAD Floor Plan Uploader (`WEB_BOQ_UPLOAD`)
* **Category / Name**: `sourceCategory: "WEBSITE"` · `sourceName: "BOQ CAD Uploader"`
* **Ingestion Mode**: Webhook with multipart file upload to Supabase Storage / S3 bucket.
* **Idempotency Key**: `originKey: website:boq:<file_hash_or_phone_timestamp>`
* **Metadata Payload**:
  ```json
  {
    "channel": "WEBSITE",
    "subChannel": "WEB_BOQ_UPLOAD",
    "attachedFiles": [
      { "name": "5th_Floor_Workstation_Layout.dwg", "url": "https://.../boq-files/..." },
      { "name": "Architect_Furniture_BOQ.xlsx", "url": "https://.../boq-files/..." }
    ],
    "targetHandoverDate": "2026-12-15",
    "materialPreference": "Prelam MDF + 2mm PVC Edge + Matte Black Metal Frame"
  }
  ```
* **Auto-Scoring**: Base Score = 80 points (Hot Lead). A customer with ready CAD/BOQ files is in active purchasing mode.
* **Response SLA**: < 10 minutes telephone acknowledgement; formal component-level BOQ quotation delivered within 24 hours.
* **First-Touch Action**: WhatsApp: *"We have received your CAD layout. Our senior estimation engineer is calculating component quantities right now."*
* **Routing**: Direct to Senior Technical Estimator + Senior Sales Director.

#### 1.3 Interactive Cost Calculator (`WEB_COST_CALCULATOR`)
* **Category / Name**: `sourceCategory: "WEBSITE"` · `sourceName: "Fit-Out Cost Calculator"`
* **Ingestion Mode**: Automated Webhook triggered when user inputs area (sq. ft.) and seat count to unlock estimate.
* **Idempotency Key**: `originKey: website:calc:<phone>:<date_YYYYMMDD>`
* **Metadata Payload**: Area in sq. ft., seat count, cabin count, estimated budget calculated on screen (e.g. `₹18,50,000`).
* **Auto-Scoring**: Base Score = 50 points.
* **Response SLA**: < 30 minutes.
* **First-Touch Action**: Automated WhatsApp delivering the exact calculation breakdown with an invitation to refine specifications with an estimator.

#### 1.4 Gated Lead Magnet (`WEB_LEAD_MAGNET`)
* **Category / Name**: `sourceCategory: "WEBSITE"` · `sourceName: "Specifier Lookbook Download"`
* **Ingestion Mode**: Webhook on form submit before delivering asset download link.
* **Idempotency Key**: `originKey: website:magnet:<asset_id>:<email>`
* **Metadata Payload**: Asset downloaded (e.g., `"2026 Commercial Lookbook"` or `"Architect CAD Block Library"`), profession (Architect / Facilities / Student / Dealer).
* **Auto-Scoring**: If profession is Architect/Builder: 45 points (Warm). If Student/Other: 15 points (Cold/Nurture).
* **First-Touch Action**: Automated email and WhatsApp delivering the PDF link. No immediate sales call unless score ≥ 45.

#### 1.5 Website Floating WhatsApp Click-to-Chat (`WEB_WHATSAPP_WIDGET`)
* **Category / Name**: `sourceCategory: "WEBSITE"` · `sourceName: "WhatsApp Chat Widget"`
* **Ingestion Mode**: Ingested via WhatsApp Business API (Wati/Interakt) webhook upon first inbound customer message.
* **Idempotency Key**: `originKey: whatsapp:<wa_phone_number>`
* **Metadata Payload**: Inbound message text, visitor referral URL, timestamp.
* **Auto-Scoring**: Base Score = 60 points.
* **Response SLA**: < 2 minutes (Automated interactive chatbot flow with human sales rep handover).
* **Routing**: Inbound chat desk round-robin.

#### 1.6 Website Direct Click-to-Call (`WEB_CLICK_TO_CALL`)
* **Category / Name**: `sourceCategory: "WEBSITE"` · `sourceName: "Click to Call Header"`
* **Ingestion Mode**: Cloud Telephony Webhook (Exotel/Knowlarity) logged when user taps `tel:+919327951132`.
* **Idempotency Key**: `originKey: telephony:call:<call_sid>`
* **Metadata Payload**: Caller number, call duration, recording URL, IVR selection.
* **Auto-Scoring**: Base Score = 65 points.
* **Response SLA**: Immediate live bridge or callback within 10 minutes if missed.

#### 1.7 Organic Local Search (`SEO_ORGANIC_LOCAL`)
* **Category / Name**: `sourceCategory: "ORGANIC_SEO"` · `sourceName: "City Pillar: Ahmedabad / GIFT City"`
* **Ingestion Mode**: Web form tagged with `utm_source: "organic"`.
* **Idempotency Key**: `originKey: organic:<email_or_phone>:<date>`
* **Auto-Scoring**: Base Score = 55 points. High conversion rate due to unprompted high intent.

#### 1.8 Google Business Profile (`GOOGLE_BUSINESS_PROFILE`)
* **Category / Name**: `sourceCategory: "DIRECT"` · `sourceName: "Google Business Profile Bodakdev / Kheda"`
* **Ingestion Mode**: Virtual tracking number logged via telephony API or manual entry by sales rep taking the call.
* **Idempotency Key**: `originKey: gbp:<phone>:<date>`
* **Auto-Scoring**: Base Score = 60 points.

---

### CHANNEL 2: PAID PERFORMANCE ADVERTISING (PPC & Paid Social)

#### 2.1 Google Search Ads (`GOOGLE_SEARCH_ADS`)
* **Category / Name**: `sourceCategory: "GOOGLE_ADS"` · `sourceName: "Search: Modular Workstations Gujarat"`
* **Ingestion Mode**: Webhook from dedicated landing page capture form with full UTM and GCLID capture.
* **Idempotency Key**: `originKey: google_ads:<gclid_or_timestamp_phone>`
* **Metadata Payload**:
  ```json
  {
    "channel": "GOOGLE_ADS",
    "subChannel": "GOOGLE_SEARCH_ADS",
    "campaign": "Search_Workstations_Ahmedabad_GIFT",
    "adGroup": "Modular_Workstations_Manufacturer",
    "keyword": "office workstation manufacturer ahmedabad",
    "matchType": "phrase",
    "gclid": "EAIaIQobChMI...",
    "device": "mobile",
    "landingPage": "https://dfurn.in/commercial/workspaces"
  }
  ```
* **Auto-Scoring**: Base Score = 65 points.
* **Response SLA**: < 10 minutes.
* **Attribution Value**: Directly mapped to campaign ad spend for real-time ROAS calculations.

#### 2.2 Google Performance Max & Display Retargeting (`GOOGLE_PMAX_ADS` & `GOOGLE_DISPLAY_RETARGETING`)
* **Category / Name**: `sourceCategory: "GOOGLE_ADS"` · `sourceName: "PMax / Display Remarketing"`
* **Ingestion Mode**: Webhook with UTM tracking.
* **Auto-Scoring**: Base Score = 50 points (Display leads generally carry slightly lower intent than active Search queries).

#### 2.3 Meta Native Instant Lead Generation Forms (`META_LEAD_FORMS`)
* **Category / Name**: `sourceCategory: "META_ADS"` · `sourceName: "Meta Lead Gen: Commercial Workspace Lookbook"`
* **Ingestion Mode**: Real-time webhook from Meta Webhooks API (`leadgen` payload) routed through Make.com or Next.js route handler.
* **Idempotency Key**: `originKey: meta:<leadgen_id>`
* **Metadata Payload**:
  ```json
  {
    "channel": "META_ADS",
    "subChannel": "META_LEAD_FORMS",
    "ad_id": "12020593849102",
    "form_id": "938201948201",
    "leadgen_id": "492019482019",
    "answers": {
      "full_name": "Rajesh Patel",
      "phone_number": "+919825012345",
      "email": "rajesh@patelenterprises.in",
      "workstation_count": "50 to 100 Seats",
      "project_city": "Ahmedabad (SG Highway)"
    }
  }
  ```
* **Auto-Scoring**: Base Score = 50 points. If question *"Is your project timeline within 30 days?"* is Yes: +15 points.
* **Response SLA**: < 15 minutes. (Meta leads decay rapidly after 30 minutes).

#### 2.4 Meta Click-to-WhatsApp Ads (`META_CLICK_TO_WHATSAPP`)
* **Category / Name**: `sourceCategory: "META_ADS"` · `sourceName: "CTWA Instagram Reels Video"`
* **Ingestion Mode**: WhatsApp Business API webhook when user enters chat from ad.
* **Idempotency Key**: `originKey: meta_ctwa:<wa_id>:<ad_id>`
* **Metadata Payload**: Ad ID, source app (Instagram), initial message text.
* **Auto-Scoring**: Base Score = 65 points. High engagement channel.
* **Response SLA**: < 2 minutes automated greeting; < 10 minutes live sales rep takeover.

#### 2.5 LinkedIn Sponsored Lead Gen Forms (`LINKEDIN_SPONSORED_LEAD`)
* **Category / Name**: `sourceCategory: "LINKEDIN"` · `sourceName: "LinkedIn Lead Gen: Facilities Directors"`
* **Ingestion Mode**: LinkedIn Lead Sync API / Webhook.
* **Idempotency Key**: `originKey: linkedin:<lead_id>`
* **Metadata Payload**: Job Title (e.g. *"Head of Administration & Facilities"*), Company Name, Company Size, LinkedIn Profile URL.
* **Auto-Scoring**: Base Score = 75 points (Extremely high decision-maker authority).
* **Response SLA**: < 30 minutes.

---

### CHANNEL 3: B2B MARKETPLACES (Aggregators & Industrial Directories)

#### 3.1 IndiaMART Push Buy Leads (`INDIAMART_BUY_LEAD`)
* **Category / Name**: `sourceCategory: "INDIAMART"` · `sourceName: "IndiaMART Push Lead Manager"`
* **Ingestion Mode**: Automated HTTP POST from IndiaMART Lead Manager Push API.
* **Idempotency Key**: `originKey: indiamart:query:<QUERY_ID>`
* **Metadata Payload**:
  ```json
  {
    "channel": "INDIAMART",
    "subChannel": "INDIAMART_BUY_LEAD",
    "queryId": "Q109482019",
    "senderName": "Sunil Shah",
    "senderMobile": "+919879011223",
    "senderCity": "Sanand, Gujarat",
    "productName": "Modular Office Workstation 4 Seater",
    "quantity": "60 Pieces",
    "buyerEstimatedBudget": "₹2,50,000",
    "sharedLeadCount": 4
  }
  ```
* **Auto-Scoring**: Base Score = 60 points.
* **Response SLA**: **CRITICAL: < 90 SECONDS**.
* **First-Touch Action**: The moment IndiaMART pushes the webhook, fire an automated WhatsApp template to `senderMobile`: *"Hi [Name], thank you for inquiring about Modular Workstations on IndiaMART. D'furn Modular Systems operates a 48,000 sq. ft. plant in Kheda, Gujarat. Here is our product catalog and pricing sheet..."*
* **Routing**: Marketplace rapid response desk.

#### 3.2 IndiaMART Direct Catalog Inquiries (`INDIAMART_DIRECT_INQUIRY`)
* **Category / Name**: `sourceCategory: "INDIAMART"` · `sourceName: "IndiaMART Catalog Direct Call/PNS"`
* **Ingestion Mode**: Ingested via IndiaMART Preferred Number Service (PNS) call recording log.
* **Idempotency Key**: `originKey: indiamart:call:<CALL_ID>`
* **Auto-Scoring**: Base Score = 70 points (Direct catalog inquiries have zero shared competitors).

#### 3.3 TradeIndia & Justdial Leads (`TRADEINDIA_INQUIRY` & `JUSTDIAL_COMMERCIAL`)
* **Category / Name**: `sourceCategory: "TRADEINDIA"` / `sourceCategory: "JUSTDIAL"`
* **Ingestion Mode**: Email parser / Webhook API.
* **Idempotency Key**: `originKey: tradeindia:<lead_id>` / `originKey: justdial:<lead_id>`
* **Auto-Scoring**: TradeIndia = 55 points; Justdial = 45 points (higher retail noise).

#### 3.4 ExportersIndia / Overseas Portals (`EXPORTERS_INDIA`)
* **Category / Name**: `sourceCategory: "EXPORT"` · `sourceName: "ExportersIndia Hospitality RFQ"`
* **Ingestion Mode**: Webhook / Email parser.
* **Idempotency Key**: `originKey: export:<inquiry_id>`
* **Metadata Payload**: Destination Country (e.g. USA, UAE), Container Volume (FCL/LCL), Port of Discharge.
* **Auto-Scoring**: Base Score = 75 points. Routed directly to Export Division Head.

---

### CHANNEL 4: ARCHITECT, INTERIOR DESIGNER & PMC SPECIFIER NETWORK

#### 4.1 Registered Architecture Firm Project Inquiries (`ARCHITECT_STUDIO_DIRECT`)
* **Category / Name**: `sourceCategory: "ARCHITECT"` · `sourceName: "Architect Studio Direct BOQ"`
* **Ingestion Mode**: Sales Representative Manual Milestone Wizard or Architect Specifier Web Portal.
* **Idempotency Key**: `originKey: architect:<studio_id>:<client_project_name>`
* **Metadata Payload**:
  ```json
  {
    "channel": "ARCHITECT",
    "subChannel": "ARCHITECT_STUDIO_DIRECT",
    "architectStudioName": "Studio Praxis Architects, Bodakdev",
    "principalArchitect": "Ar. Snehal Patel",
    "councilOfArchitectureReg": "CA/2012/54821",
    "endClientName": "Fintech Solutions Pvt. Ltd.",
    "commissionModel": "TRADE_SPECIFICATION_MARGIN_10_PERCENT",
    "boqDrawingsSupplied": true
  }
  ```
* **Auto-Scoring**: Base Score = 85 points (Hot Lead). Institutional specification with captive client.
* **Response SLA**: < 2 hours personal acknowledgment; 24 hours BOQ turnaround.
* **Routing**: Dedicated Architectural Key Accounts Lead.

#### 4.2 Freelance Commercial Interior Designer (`INTERIOR_DESIGNER_DIRECT`)
* **Category / Name**: `sourceCategory: "ARCHITECT"` · `sourceName: "Interior Designer Project"`
* **Ingestion Mode**: Manual Wizard or WhatsApp Ingest.
* **Auto-Scoring**: Base Score = 70 points.

#### 4.3 Project Management Consultancy (PMC) Tender (`PMC_FIRM_TENDER`)
* **Category / Name**: `sourceCategory: "PMC"` · `sourceName: "PMC Formal Sourcing Package"`
* **Ingestion Mode**: Manual Wizard entry from formal tender email (e.g., CBRE, JLL Project Management).
* **Idempotency Key**: `originKey: pmc:<pmc_firm_name>:<package_number>`
* **Metadata Payload**: Package Reference, Mandatory Testing Standards (BIFMA X5.5, GreenPro), Bid Submission Deadline.
* **Auto-Scoring**: Base Score = 90 points.
* **Routing**: Senior Contracts & Estimation Committee.

#### 4.4 Specifier Box QR Code Scan (`SPECIFIER_BOX_QR`)
* **Category / Name**: `sourceCategory: "ARCHITECT"` · `sourceName: "Specifier Box QR Scan"`
* **Ingestion Mode**: Web portal intake triggered when architect scans QR on physical wood/metal sample box.
* **Idempotency Key**: `originKey: specifier_box:<box_serial_number>:<architect_phone>`
* **Metadata Payload**: Box Serial (e.g. `DF-BOX-0042`), Architect Firm, Samples requested.
* **Auto-Scoring**: Base Score = 75 points.

---

### CHANNEL 5: INSTITUTIONAL, PSU & GOVERNMENT PROCUREMENT

#### 5.1 Government e-Marketplace Direct Purchase (`GEM_DIRECT_PURCHASE`)
* **Category / Name**: `sourceCategory: "GEM"` · `sourceName: "GeM Direct L1 Order"`
* **Ingestion Mode**: Manual entry by Tender Desk upon receiving GeM PO notification.
* **Idempotency Key**: `originKey: gem:order:<GEM_CONTRACT_NUMBER>`
* **Metadata Payload**: GeM Contract Number, Buying Department (e.g. *"Gujarat Agricultural University"*), Delivery Period, L1 Price.
* **Auto-Scoring**: 100 points (Direct Purchase Order ready for conversion).

#### 5.2 GeM Custom Bid / Reverse Auction (`GEM_CUSTOM_BID`)
* **Category / Name**: `sourceCategory: "GEM"` · `sourceName: "GeM Custom Bid Participation"`
* **Ingestion Mode**: Manual Tender Registration Wizard.
* **Idempotency Key**: `originKey: gem:bid:<BID_NUMBER>`
* **Metadata Payload**: Bid Number, EMD Amount, Technical Eligibility Checklist, Due Date.
* **Auto-Scoring**: 65 points (Requires competitive bidding).
* **Routing**: Tender & Government Procurement Executive.

#### 5.3 Gujarat State e-Procurement (`NPROCURE_GUJARAT`)
* **Category / Name**: `sourceCategory: "GOVERNMENT_TENDER"` · `sourceName: "nProcure Gujarat State Tender"`
* **Ingestion Mode**: Manual Tender Registration Wizard.
* **Idempotency Key**: `originKey: nprocure:tender:<TENDER_ID>`
* **Metadata Payload**: Tender ID, Department (e.g. *"Gujarat Metro Rail Corporation"*), Estimated Value in ₹.
* **Auto-Scoring**: 70 points.

---

### CHANNEL 6: REAL ESTATE, DEVELOPER & PIPELINE MONITORING

#### 6.1 GujRERA Commercial Project Tracking (`GUJRERA_PROJECT_TRACKER`)
* **Category / Name**: `sourceCategory: "REAL_ESTATE_PIPELINE"` · `sourceName: "GujRERA OC Handover Monitor"`
* **Ingestion Mode**: Monthly CSV Import or Manual Wizard entry by Business Development Rep.
* **Idempotency Key**: `originKey: gujrera:<rera_reg_number>:<tenant_or_tower>`
* **Metadata Payload**: RERA Registration Number, Developer Name, Commercial Tower Location, Occupancy Certificate Date, Corporate Tenant Name.
* **Auto-Scoring**: Base Score = 60 points.
* **Routing**: Field Corporate Acquisition Executive.

#### 6.2 Commercial Leasing Broker Referral (`LEASING_BROKER_REFERRAL`)
* **Category / Name**: `sourceCategory: "REFERRAL"` · `sourceName: "Commercial Leasing Broker Introduction"`
* **Ingestion Mode**: Manual Milestone Wizard.
* **Idempotency Key**: `originKey: broker:<broker_company>:<client_name>`
* **Metadata Payload**: Broker Name, Brokerage Firm (CBRE/Colliers/Local), Commission Structure (2% referral fee).
* **Auto-Scoring**: Base Score = 80 points (Warm corporate tenant who just signed a lease).

---

### CHANNEL 7: OUTBOUND ACCOUNT-BASED MARKETING (ABM) & DIRECT SALES

#### 7.1 LinkedIn ABM Direct Outreach (`LINKEDIN_OUTBOUND_COLD`)
* **Category / Name**: `sourceCategory: "OUTBOUND"` · `sourceName: "LinkedIn ABM Facilities Head"`
* **Ingestion Mode**: Manual entry / Chrome Extension logger when corporate prospect responds to connection.
* **Idempotency Key**: `originKey: linkedin:outbound:<linkedin_vanity_name>`
* **Auto-Scoring**: Base Score = 60 points.

#### 7.2 Industrial Park Direct Canvassing (`INDUSTRIAL_PARK_CANVASSING`)
* **Category / Name**: `sourceCategory: "OUTBOUND"` · `sourceName: "Field Visit: Sanand / Changodar GIDC"`
* **Ingestion Mode**: Mobile ERP App Quick Entry (`/app/enquiries`) by field sales rep immediately after visiting factory or corporate office.
* **Idempotency Key**: `originKey: field:<salesperson_id>:<company_name>:<date>`
* **Auto-Scoring**: Base Score = 55 points.

#### 7.3 Trade Exhibition Badge Scan (`EXHIBITION_BADGE_SCAN`)
* **Category / Name**: `sourceCategory: "EVENT"` · `sourceName: "ACETECH Ahmedabad 2026 Stall Scan"`
* **Ingestion Mode**: Batch CSV Import from exhibition badge scanner software.
* **Idempotency Key**: `originKey: event:acetech_2026:<badge_id>`
* **Auto-Scoring**: Base Score = 60 points.

#### 7.4 Bodakdev Experience Center Walk-in (`EXPERIENCE_CENTER_WALKIN`)
* **Category / Name**: `sourceCategory: "DIRECT"` · `sourceName: "Bodakdev Office Walk-in Consultation"`
* **Ingestion Mode**: Mobile ERP / Tablet Milestone Wizard at 807 Akshar Square reception.
* **Idempotency Key**: `originKey: walkin:bodakdev:<phone>:<date>`
* **Auto-Scoring**: Base Score = 85 points (High-intent visitor physically at showroom).
* **Response SLA**: Immediate consultation by on-duty design consultant.

---

### CHANNEL 8: REFERRAL, REPEAT & DEALER DISTRIBUTOR NETWORK

#### 8.1 Existing Client Expansion / Repeat Order (`CLIENT_REPEAT_ORDER`)
* **Category / Name**: `sourceCategory: "REFERRAL"` · `sourceName: "Existing Client Additional Workstations"`
* **Ingestion Mode**: Linked directly to existing `Client` record in ERP via Milestone Wizard.
* **Idempotency Key**: `originKey: repeat:client:<client_id>:<date>`
* **Auto-Scoring**: Base Score = 90 points (Very low CAC, proven credit history).

#### 8.2 Regional B2B Furniture Dealer Wholesale (`REGIONAL_DEALER_WHOLESALE`)
* **Category / Name**: `sourceCategory: "DEALER"` · `sourceName: "Dealer Stock Order: Surat / Rajkot"`
* **Ingestion Mode**: Dealer Portal / Manual Wizard.
* **Idempotency Key**: `originKey: dealer:<dealer_id>:<order_month>`
* **Auto-Scoring**: Base Score = 75 points.

---

## 3. Master Data Ingestion Pipeline & ERP Database Mapping

### Database Field Mappings in Dfurn ERP (`Enquiry` Model)

| Ingestion Parameter | Prisma `Enquiry` Field | Field Type | Example Stored Value |
| :--- | :--- | :--- | :--- |
| Channel Hierarchy | `sourceCategory` | `String?` | `"WEBSITE"`, `"GOOGLE_ADS"`, `"INDIAMART"`, `"ARCHITECT"`, `"GEM"` |
| Sub-Channel Tag | `sourceName` | `String?` | `"BOQ CAD Uploader"`, `"IndiaMART Push Lead Manager"`, `"Specifier Box QR Scan"` |
| Idempotency Key | `originKey` | `String? @unique` | `indiamart:query:Q109482019`, `website:boq:9825012345_20261102` |
| Full Audit Metadata | `origin` | `Json?` | Stored as `{ channel, externalId, receivedAt, payload: { ... } }` |
| Client Association | `clientId` | `String` | Foreign key to `Client` record (matches by phone/email or creates new) |
| Monotonic Funnel | `stage` | `String` | Starts at `"New"`; advances to `"Qualified"`, `"Quoted"`, `"Converted"` |
| Active State | `outcome` | `String` | Starts at `"Open"`; marked `"Lost"` only with mandatory reason |
| Est. Financial Value | `estimatedBudget` | `Float?` | `₹18,50,000.00` |
| Project Scope Brief | `brief` | `String? @db.Text` | Detailed customer requirements in client voice |
| Property Classification| `propertyType` | `String?` | `"Commercial Office"`, `"Institutional"`, `"Hospitality"`, `"Healthcare"` |
| Target Handover SLA | `expectedTimeline` | `String?` | `"Urgent (<2 weeks)"`, `"1 Month"`, `"2-3 Months"`, `"Flexible"` |

---

## 4. UI / UX Implementation Guidelines in Dfurn Lead Portal

Following Dfurn's locked owner design mandates:

2. **Channel Filter Pills (`pillToggle`)**:
   - Short choice selectors (e.g. Master Channels: `All`, `Website`, `Google Ads`, `IndiaMART`, `Architects`, `GeM`) must render as horizontal pill toggles.
   - **Active/Selected State is Strictly Black (`#000000`)**, with bold white text.
   - Inactive state is light gray background (`#F5F5F5`) with muted text.
   - **Orange (`#FF7700`) is strictly reserved for primary CTA buttons** (e.g., `+ Create Enquiry`, `Save Draft`, `Verify Lead`).
3. **Status Tri-State Colors**:
   - Green (`#27AE60`): `Converted`, `Approved`, `Won`.
   - Orange (`#FF7700`): `New`, `Action Needed`, `Follow-up Required`.
   - Red (`#E74C3C`): `Lost`, `Hold`, `Rejected`.
   - Never invent a fourth status color.
4. **Dimensions Format**:
   - In product scope line items (`EnquiryItem`), dimensions must always read:  
     `L 1400 × B 700 × H 750 mm`  
     Never use `W` (Width) or unformatted text like `1400x700x750mm`.
5. **No Duplicate Phone Check on Manual Entry**:
   - In modular contract manufacturing, branch offices and project coordinators share phone lines. The portal must allow duplicate phone numbers on manual client creation, resolving existing clients through an explicit picker.
6. **Milestone Wizard for Manual Lead Entry**:
   - Creation of manual inquiries must follow a 4-step wizard (`wizard-stepper`):
     - Milestone 1: Client Discovery (Name, Organization, City, Phone).
     - Milestone 2: Channel Attribution (Channel pill, Sub-channel pill, Campaign / Referrer).
     - Milestone 3: Project Scope & Dimensions (Property type, Workstation seats, Dimensions in `L B H mm`, Budget).
     - Milestone 4: Assignment & Initial Action (Salesperson, SLA reminder, Automated WhatsApp toggle).
