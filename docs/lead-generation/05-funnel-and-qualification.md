# Phase 5: Lead Funnel, Qualification Framework, and Conversion Architecture

**Company**: Dfurn Modular Systems Pvt. Ltd. (https://dfurn.in)  
**Target Funnel Velocity**: Lead Capture to Quotation within 24 Hours · Quotation to Order within 14–21 Days  

---

## 1. End-to-End B2B Lead Conversion Funnel

Commercial furniture sales require a disciplined multi-touch conversion architecture. The funnel bridges digital marketing with physical factory manufacturing:

```mermaid
flowchart TD
    subgraph STAGE_1["Stage 1: Acquisition & First Touch"]
        A1["Google Ads / Commercial SEO"] --> B["Landing Page / Sticky WhatsApp CTA"]
        A2["IndiaMART / Marketplace"] --> B
        A3["Architect / Designer Network"] --> B
        A4["Real Estate / GujRERA Pipeline"] --> B
    end

    subgraph STAGE_2["Stage 2: Rapid Lead Triage (SLA < 15 Min)"]
        B --> C{"Intake Qualification & Scoring"}
        C -->|"Score < 40: Unqualified / Retail"| D["Auto-Reply with Digital Catalog / Retail Partner Route"]
        C -->|"Score >= 40: Qualified MQL"| E["Auto WhatsApp Acknowledgement + Sales Rep Call Alert"]
    end

    subgraph STAGE_3["Stage 3: Discovery & Technical Scope (Day 0 - Day 1)"]
        E --> F["Discovery Call: Quantity, Floor Plan, Finishes"]
        F --> G{"CAD / Floor Plan Available?"}
        G -->|"Yes"| H["Internal Estimation: Component BOQ Draft"]
        G -->|"No"| I["Complimentary Site Measurement / 2D Layout Plan"]
        I --> H
    end

    subgraph STAGE_4["Stage 4: Quotation Delivery & Proof (Day 1 - Day 3)"]
        H --> J["Deliver Formal Quotation + 3D Render + Factory Video"]
        J --> K["Schedule Factory Visit (Kheda) or Showroom Mockup (Bodakdev)"]
    end

    subgraph STAGE_5["Stage 5: Negotiation & Closing (Day 4 - Day 21)"]
        K --> L["Executive Pricing Alignment & Slab Discount Review"]
        L --> M["Sample Workstation Sign-Off on Site"]
        M --> N["PO Issued · 50% Advance Received · Job Order Created in ERP"]
    end
```

---

## 2. Lead Scoring and Qualification Framework (CHANCE Model)

To prevent sales engineers from wasting time chasing retail shoppers looking for a single study desk, D'furn must implement the **CHANCE Qualification Framework** (Capacity, Hierarchy, Application, Need, Cash/Budget, Execution Timeline):

```
LEAD QUALIFICATION SCORECARD (Total: 100 Points)

CRITERION                      POINTS RANGE   SCORING LOGIC
──────────────────────────────────────────────────────────────────────────────────────────
1. Order Quantity & Scale      0 to 30 pts    • 100+ Workstations / Full Floor: 30 pts
                                              • 25 to 99 Workstations: 20 pts
                                              • 10 to 24 Workstations: 10 pts
                                              • < 10 Workstations / Retail Single Item: 0 pts

2. Budget / Opportunity Value  0 to 20 pts    • > ₹20 Lakhs: 20 pts
                                              • ₹5 Lakhs to ₹20 Lakhs: 15 pts
                                              • ₹1.5 Lakhs to ₹5 Lakhs: 10 pts
                                              • < ₹1.5 Lakhs: 0 pts

3. Project Timeline            0 to 20 pts    • Urgent (< 3 weeks): 20 pts
                                              • 1 Month: 15 pts
                                              • 2 to 3 Months: 10 pts
                                              • > 3 Months / Indefinite: 5 pts

4. Decision Maker Access       0 to 15 pts    • Direct Owner / Facilities Director: 15 pts
                                              • Commissioned Architect / PMC with Mandate: 12 pts
                                              • Intermediate Junior Clerk / General Contractor: 5 pts

5. Geographic Location         0 to 15 pts    • Gujarat (Ahmedabad, GIFT City, Vadodara, Surat): 15 pts
                                              • Western India (Mumbai, Pune, Rajasthan): 10 pts
                                              • Rest of India / Export Container: 5 to 10 pts
──────────────────────────────────────────────────────────────────────────────────────────
TOTAL SCORE:                   0 to 100 pts
```

### Lead Classification Actions
- **Hot Lead (Score 75 to 100)**: Assigned immediately to Senior Sales Director. Personal phone call within 15 minutes. Site visit scheduled within 24 hours.
- **Warm Lead (Score 45 to 74)**: Assigned to Standard Sales Executive. Call within 2 hours. WhatsApp catalog sent immediately.
- **Cold / Unqualified Lead (Score < 45)**: Filtered out of sales reps' physical call queues. Auto-replied with standard PDF retail catalog and referred to local dealer network.

---

## 3. High-Converting Landing Pages, Lead Magnets, and Flows

### High-Impact Lead Magnets (To Capture B2B Buyers Early)
1. **The 2026 Commercial Workspace Specifier Lookbook (PDF)**:
   - High-resolution portfolio of modular workstation topologies, cable-management details, color finishes, and BIFMA standards.
   - Gated behind: Name, Work Email, Mobile Number, Company Name, Workstation Count required.
2. **The Gujarat Commercial Office Fit-Out Cost Calculator (Spreadsheet / Interactive Widget)**:
   - Allows facilities managers to calculate their estimated furniture budget based on floor area (sq. ft.) and headcount.
   - Instant preliminary budget estimation generated upon phone verification.
3. **The Architect 2D/3D CAD Library Bundle (.DWG & .RFA)**:
   - Complete CAD blocks of workstations, executive desks, and conference layouts ready for drag-and-drop into AutoCAD drawings.
   - Designed specifically to capture architects and interior designers.

### The "Submit Your BOQ" Quote-Request Flow
Replace the confusing "Bag of Quotation" e-commerce cart (`/boq`) with a streamlined 3-step project intake flow:

```
STEP 1: Project Scope
├── Property Type: [Commercial Office / School / Hospital / Hotel / Residence]
├── Estimated Area or Workstation Count: [Number of Seats]
└── City / Project Location: [City Name]

STEP 2: Technical Documents
├── Upload Floor Plan / BOQ: [Drag & Drop .DWG, .PDF, .XLSX]
└── Material / Understructure Preference: [Metal Frame / Full Prelam / Custom]

STEP 3: Contact & Delivery SLA
├── Full Name & Company Name
├── Direct Phone / WhatsApp Number
└── Target Delivery Date
└── CTA: [Request Factory-Direct BOQ Quote within 24 Hours]
```

---

## 4. Multi-Channel Follow-Up Cadences and Word-for-Word Scripts

Speed and structured persistence dictate B2B closing rates. In manufacturing sales, 80% of deals close between the 3rd and 5th contact.

### Cadence Timeline Overview

```
LEAD FOLLOW-UP CADENCE TIMELINE

Day 0 (0-15 Min)  ──► Auto WhatsApp Confirmation + Immediate Discovery Call
Day 1 (24 Hours)  ──► BOQ & Estimate Delivery via WhatsApp + Email + Review Call
Day 3 (72 Hours)  ──► Engineering Value-Add / Alternate Finish Optimization Call
Day 7 (1 Week)    ──► Factory Tour Invitation (Kheda) / Physical Mockup Proposal
Day 14 (2 Weeks)  ──► Commercial Decision Follow-Up & Milestone Advance Alignment
Day 30 (1 Month)  ──► Dormant Lead Re-engagement Check-in
```

---

### Script 1: Day 0 Immediate Telephone Discovery Script (< 15 Min SLA)

*Context: Sales Executive calls the prospect within 15 minutes of web form or IndiaMART intake.*

> **Sales Executive**: "Good morning, [Prospect Name]. This is [Rep Name] calling from D'furn Modular Systems in Bodakdev, Ahmedabad. I noticed your inquiry regarding modular workstations for your new commercial office space in [City]. Am I catching you at an okay time for two brief minutes?"  
>   
> **Prospect**: "Yes, go ahead."  
>   
> **Sales Executive**: "Excellent. We operate a 48,000 sq. ft. manufacturing facility in Kheda specializing in factory-direct modular workstations and office setups. To make sure our technical estimation team gives you an exact component-level quote rather than generic numbers:  
> 1. Roughly how many workstation seats and cabins are you planning for this space?  
> 2. Do you have a 2D AutoCAD layout or preliminary floor plan ready, or would you like our design team to do a complimentary space layout for you?  
> 3. What is your target handover or move-in date?"  
>   
> **Prospect**: [Provides details].  
>   
> **Sales Executive**: "Understood. I have made a note of your requirement for [X] workstations with a target handover in [Month]. I am sending our 2026 Commercial Lookbook and finish options to your WhatsApp right now. If you can share your floor plan on that WhatsApp chat, our estimation team will deliver a priced BOQ within 24 hours. Will you be available tomorrow at 3 PM for a quick 10-minute review call on the numbers?"  
>   
> **Prospect**: "Yes, that sounds good."  
>   
> **Sales Executive**: "Thank you, [Prospect Name]. Look forward to partnering on this project."

---

### Script 2: Day 0 Automated WhatsApp Delivery (Sent within 90 Seconds)

*Context: Sent automatically via WhatsApp Business API upon form intake.*

```
Hello [Prospect Name],

Thank you for contacting D'furn Modular Systems Pvt. Ltd.

We are an Indian contract manufacturer specializing in modular office workstations, executive desks, and institutional furniture, operating our 48,000 sq. ft. industrial plant in Kheda and corporate office in Bodakdev, Ahmedabad.

📄 Download our 2026 Commercial Workspace Lookbook:
https://dfurn.in/assets/catalog/dfurn-commercial-2026.pdf

To receive a detailed BOQ quotation within 24 hours:
👉 Simply reply to this chat with your AutoCAD floor plan or room dimensions.

Our Technical Estimator, [Rep Name], is reviewing your project details now.
Direct Desk: +91 93279 51132 · Ahmedabad, Gujarat
```

---

### Script 3: Day 1 Quotation Delivery Email and WhatsApp Sequence

*Email Subject*: Commercial Furniture Quotation & BOQ Specification – [Client Company Name] · D'furn Modular Systems

```
Dear [Prospect Name],

Following our discovery discussion yesterday, our technical engineering team has completed the preliminary Bill of Quantities (BOQ) and component-level cost estimation for your project at [Site Location].

Please find attached:
1. Detailed BOQ Breakdown (DFURN-QUO-[Number].pdf)
2. Material & Finish Specification Sheet (Mild Steel Understructure + Prelam Board)
3. 2D Cluster Layout Drawing (.pdf)

Key Commercial Highlights:
• Workstation Cluster: [e.g., 4-Seater Linear Pod with Acoustic Fabric Screen]
• Dimensions: L 1400 × B 700 × H 750 mm per seat
• Structure: Heavy-gauge CRCA mild steel with pure polyester powder coating
• Board: 25mm Prelaminated particle board with 2mm PVC edge-banding
• Factory Direct Value: ₹[Amount] + GST
• Manufacturing & Dispatch SLA: 21 calendar days from advance receipt

Would you be open to a 10-minute review call today at 3:30 PM to discuss finish selections or custom adjustments?

Warm regards,

[Rep Name]
Senior Technical Sales Engineer
D'furn Modular Systems Pvt. Ltd.
807, Akshar Square, Sandesh Press Rd, Bodakdev, Ahmedabad - 380054
Factory: Traj, Kheda-Tarapur Highway, Gujarat
Mobile / WhatsApp: +91 93279 51132
Website: https://dfurn.in
```

---

### Script 4: Day 7 Factory Tour Invitation Script (High-Ticket Closer)

*Context: Sent when prospect has received the quotation but is comparing prices with local fabricators or national brands.*

> **Sales Executive (Phone/WhatsApp)**: "Hi [Prospect Name], hope your week is going well. We know selecting a furniture manufacturing partner for a [X]-seat facility is a major long-term commitment.  
>   
> Because we manufacture everything 100% in-house, we would like to invite you and your project architect to visit our **48,000 sq. ft. manufacturing plant in Kheda** (just 45 minutes from Ahmedabad along the highway) this Thursday or Friday.  
>   
> You can inspect our laser-cutting machines, automated powder-coating lines, and examine our sample mockups in person. We will arrange dedicated transit from our Bodakdev office if convenient. Would Thursday at 11 AM or Friday at 3 PM suit your schedule?"

---

### Script 5: Day 30 Dormant Lead Re-engagement (WhatsApp / Email)

```
Hi [Prospect Name],

Checking in regarding your commercial workspace fit-out at [Site Location].

We recently completed a 120-workstation installation for an IT headquarters in [Ahmedabad / GIFT City], and I remembered your planned expansion.

If your project timeline has shifted or you are revisiting the furniture layout, we would be delighted to update your BOQ pricing with our latest Q3 volume slabs.

Are you still planning execution for this quarter?
```

---

## 5. Metrics and Key Performance Indicators (KPIs)

To evaluate funnel health, marketing effectiveness, and sales efficiency, D'furn should track these metrics weekly:

| Metric | Target Benchmark (Commercial B2B) | Calculation Method | Action Trigger if Missed |
| :--- | :--- | :--- | :--- |
| **Response Time SLA** | **< 15 Minutes** (Business Hours) | Time elapsed from web intake to first outbound call/WhatsApp | If > 30 mins: Implement automated round-robin sales alerts |
| **Cost Per Lead (CPL)** | **₹600 to ₹1,400** (Google Search) | Total Ad Spend ÷ Total Qualified Inquiries | If > ₹1,800: Audit negative keywords and landing page bounce rate |
| **Lead-to-Quote Rate** | **35% to 50%** | (Total Formal Quotations Sent ÷ Total Leads) × 100 | If < 30%: Review initial lead qualification and sales discovery script |
| **Quote-to-Order Rate** | **20% to 30%** | (Total Signed POs ÷ Total Quotations Delivered) × 100 | If < 15%: Audit pricing competitiveness, offer factory visit, review follow-up cadence |
| **Sales Cycle Duration** | **21 to 35 Days** | Average days from first intake to advance payment receipt | If > 45 days: Introduce time-sensitive advance booking discounts |
| **Customer Acquisition Cost (CAC)** | **< 4% to 6% of Order Value** | Total Marketing & Sales Costs ÷ Total New Clients | If > 8%: Shift budget from paid ads to architect partnership program |
| **Revenue per Channel** | Tracked per Channel | Total Rupee Volume booked by Google Ads, IndiaMART, Architects | Reallocate budget to highest-grossing channel quarterly |
