# 100% Free Web & Google Maps Scraping Masterclass for D'furn

**Target Enterprise**: Dfurn Modular Systems Pvt. Ltd. (https://dfurn.in)  
**Cost**: Strictly ₹0.00 (Zero paid software, zero subscriptions, zero third-party API fees)  
**Scope**: Exact targets to scrape, copy-paste browser scripts, Google Dorks, and free public registries  

---

## PART 1: EXACTLY WHOM TO SCRAPE (The 6 High-Yield Targets)

Do not waste time scraping random retail shops. For Dfurn Modular Systems, you only scrape businesses that buy or specify furniture in batches of 20 to 500+ units.

```
WHOM TO SCRAPE (RANKED BY REVENUE VALUE)

1. Architecture & Commercial Design Studios  ──► Specifiers (Locks D'furn into client BOQs)
2. Turnkey Fit-Out & General Contractors     ──► Direct PO Issuers (Buys furniture for clients)
3. Corporates & IT Firms in Tech Corridors   ──► End-Users (Buying 50-200 workstations)
4. Private Schools, Colleges & Coaching HQs  ──► Institutional (Buying 200-1,000 classroom desks)
5. Private Hospitals & Healthcare Chains     ──► Healthcare (Buying 50-200 consultation & ward sets)
6. Hotels, Resorts & Hospitality Chains      ──► Hospitality (Buying 40-100 room casegood sets)
```

---

### Target 1: Commercial Architects & Interior Designers (The Specifiers)
* **Why Them**: One architect partnership produces 4 to 8 corporate projects every single year without ad spend.
* **Exact Google Maps Search Queries (Copy & Paste into Maps)**:
  - `architects in Bodakdev Ahmedabad`
  - `architects in SG Highway Ahmedabad`
  - `interior design firms in Prahlad Nagar Ahmedabad`
  - `commercial interior designers in Sindhu Bhavan Ahmedabad`
  - `architects in GIFT City Gandhinagar`
  - `interior designers in Alkapuri Vadodara`
  - `commercial architects in Vesu Surat`
* **What Products to Pitch**: Modular workstations, custom-dimension executive desks, acoustic dividers, powder-coated metal partitions.

### Target 2: Commercial Turnkey Fit-Out Contractors (The Buyers)
* **Why Them**: They win complete office build-out contracts and outsource all factory furniture manufacturing.
* **Exact Google Maps Search Queries**:
  - `turnkey interior contractors Ahmedabad`
  - `commercial office interior contractors Gujarat`
  - `corporate fit-out contractors Ahmedabad`
  - `civil interior contractors Vadodara`
  - `office interior turnkey Surat`
* **What Products to Pitch**: Component BOQ manufacturing to drawings, 21-day factory delivery, CNC edge-banding precision.

### Target 3: Corporate HQs, IT Firms & GIDC Industrial Plants (The End-Users)
* **Why Them**: Direct contract orders with zero middlemen commissions.
* **Exact Google Maps Search Queries**:
  - `software companies in SG Highway Ahmedabad`
  - `IT companies in GIFT City Gandhinagar`
  - `pharmaceutical corporate office Ahmedabad`
  - `manufacturing companies in Sanand GIDC`
  - `engineering companies in Changodar Ahmedabad`
  - `chemical corporate office Vadodara`
* **What Products to Pitch**: 4-seater and 6-seater linear workstations, ergonomic task chairs, mobile compactors, steel staff lockers.

### Target 4: Private Schools, Coaching Institutes & Colleges (Institutional)
* **Why Them**: Massive annual bulk orders (April to June) before the new academic year starts.
* **Exact Google Maps Search Queries**:
  - `CBSE schools in Ahmedabad`
  - `international schools in Gandhinagar`
  - `coaching institutes in Navrangpura Ahmedabad`
  - `private engineering colleges in Gujarat`
  - `private universities near Ahmedabad`
* **What Products to Pitch**: Dual student bench-desk sets, teacher podiums, library book stacks, auditorium tip-up chairs.

### Target 5: Multispecialty Hospitals & Diagnostic Centers (Healthcare)
* **Why Them**: Regular branch expansions requiring hygienic, chemical-resistant furniture.
* **Exact Google Maps Search Queries**:
  - `multispecialty hospitals in Ahmedabad`
  - `private hospitals in SG Highway Ahmedabad`
  - `diagnostic centers in Ahmedabad`
  - `hospitals in Vadodara`
* **What Products to Pitch**: OPD doctor consultation desks, nurse station counters, bedside lockers, reception seating.

### Target 6: Hotels, Resorts & Service Apartments (Hospitality)
* **Why Them**: Complete guestroom casegoods in bulk (40 to 100 rooms).
* **Exact Google Maps Search Queries**:
  - `hotels in SG Highway Ahmedabad`
  - `hotels near GIFT City Gandhinagar`
  - `resorts near Ahmedabad`
  - `business hotels in Surat`
* **What Products to Pitch**: Engineered bed bases, upholstered headboards, luggage benches, nightstands, media wall panels.

---

## PART 2: HOW TO SCRAPE 100% FREE (Zero Paid Tools)

---

### Method 1: The 1-Click Free Google Maps Browser Console Scraper

You do not need to install software, pay for proxies, or sign up for services like Apify. You can run this directly in **Google Chrome** or **Microsoft Edge**.

#### Step-by-Step Instructions:
1. Open Google Chrome or Microsoft Edge on your computer.
2. Go to **Google Maps** (`https://www.google.com/maps`).
3. Search for your target query (for example: `architects in Bodakdev Ahmedabad`).
4. In the left-side results panel, scroll all the way down until you reach the bottom of the list (so all 20 to 40 results load onto your screen).
5. Press **F12** on your keyboard (or right-click anywhere and click **Inspect**).
6. Click on the **Console** tab at the top of the Developer Tools panel.
7. Copy the JavaScript code block below, paste it into the console, and hit **Enter**.

```javascript
// D'furn Free Google Maps Scraper (Runs 100% Free in Browser Console)
(function scrapeGoogleMaps() {
  const items = document.querySelectorAll('div[role="feed"] > div > div[jsaction]');
  const results = [];

  items.forEach((item) => {
    try {
      const nameEl = item.querySelector('.qBF1Pd');
      if (!nameEl) return;
      const name = nameEl.innerText.trim();

      const ratingEl = item.querySelector('.MW4etd');
      const rating = ratingEl ? ratingEl.innerText.trim() : '–';

      const reviewsEl = item.querySelector('.UY7F9');
      const reviews = reviewsEl ? reviewsEl.innerText.replace(/[\(\)]/g, '').trim() : '–';

      const phoneRegex = /((\+91|0)?[6-9]\d{9})|(\d{3,5}[-\s]?\d{6,8})/;
      let phone = '–';
      const textContent = item.innerText;
      const phoneMatch = textContent.match(phoneRegex);
      if (phoneMatch) phone = phoneMatch[0].trim();

      const websiteEl = item.querySelector('a[data-value="Website"]');
      const website = websiteEl ? websiteEl.href : '–';

      // Address extraction from subtitle lines
      const subtitleContainers = item.querySelectorAll('.W4Efsd');
      let address = '–';
      if (subtitleContainers.length > 1) {
        address = subtitleContainers[1].innerText.split('·')[0].trim();
      }

      results.push({
        "Business Name": name,
        "Rating": rating,
        "Reviews": reviews,
        "Phone": phone,
        "Website": website,
        "Address": address
      });
    } catch (e) {}
  });

  if (results.length === 0) {
    console.error("No results found. Make sure you scrolled down the left panel first!");
    return;
  }

  console.log(`Successfully scraped ${results.length} records! Preparing CSV download...`);

  // Convert to CSV
  const keys = Object.keys(results[0]);
  const csvRows = [keys.join(',')];
  results.forEach(row => {
    const values = keys.map(k => `"${(row[k] || '').replace(/"/g, '""')}"`);
    csvRows.push(values.join(','));
  });

  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `gmaps_leads_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  console.log("CSV Downloaded successfully!");
})();
```

#### What Happens:
- The script extracts: **Business Name**, **Rating**, **Review Count**, **Phone Number**, **Website URL**, and **Physical Address**.
- It instantly triggers an automatic download of a clean file named `gmaps_leads_YYYY-MM-DD.csv`.
- You can run this 10 to 20 times across different neighborhoods (Bodakdev, SG Highway, Prahlad Nagar, GIFT City, Sanand) to collect **500+ verified B2B leads in under 30 minutes for ₹0**.

---

### Method 2: Google Advanced Search Operators ("Google Dorks" · 100% Free)

Google's search engine indexes public PDFs, directory pages, and corporate tender pages that are completely open to the public. You can find direct corporate contact lists by pasting these search strings into standard Google:

#### 1. Finding Direct Architecture & Commercial Interior Lists with Email Addresses:
Paste this exact string into Google:
```
"architect" OR "interior designer" "Ahmedabad" ("@gmail.com" OR "@yahoo.com" OR "@outlook.com") "contact" -jobs
```
*Why it works*: Finds studio contact pages where designers have published direct email addresses.

#### 2. Finding Commercial Fit-Out RFQs and BOQs in Gujarat:
Paste this exact string into Google:
```
filetype:pdf "tender" ("modular furniture" OR "workstations" OR "office chairs") "Gujarat"
```
*Why it works*: Pulls up active government, university, and corporate tender PDF documents containing exact item quantities and specifications.

#### 3. Finding Newly Leased Corporate Offices in GIFT City:
Paste this exact string into Google:
```
site:linkedin.com/in/ ("Head of Administration" OR "Facilities Manager" OR "Procurement Manager") "GIFT City"
```
*Why it works*: Lists the exact decision-makers managing facilities at GIFT City towers.

#### 4. Finding Corporate Directors in Ahmedabad from Ministry of Corporate Affairs:
Paste this exact string into Google:
```
site:zaubacorp.com/company ("Ahmedabad" OR "Bodakdev") "Manufacture of" "incorporated" "2026"
```
*Why it works*: Shows companies registered this year in Ahmedabad with verified physical office addresses.

---

### Method 3: 100% Free Government & Public Association Registries

You never have to pay for B2B data when public government portals host verified registries:

```
FREE PUBLIC REGISTRIES IN GUJARAT

1. GujRERA Public Portal (gujrera.gujarat.gov.in)
   └── Search Commercial Projects ──► Gets Developer, Project Address, Architect Name & Email
2. Council of Architecture India (coa.gov.in)
   └── Public Architect Directory ──► Certified Architects in Ahmedabad, Surat, Baroda
3. Institute of Indian Interior Designers (iiid.in)
   └── Ahmedabad Chapter Members  ──► Full list of verified professional interior studios
4. Gujarat GIDC Directory (gidc.gujarat.gov.in)
   └── Industrial Estates (Sanand, Changodar, Vatva) ──► List of factories & corporate plants
```

#### Step-by-Step on GujRERA:
1. Visit `https://gujrera.gujarat.gov.in`.
2. Click **Project Registration** → **Registered Projects**.
3. Select **District: Ahmedabad**, **Project Type: Commercial**.
4. Click on any commercial office tower project.
5. In the public disclosure document, you will see:
   - Developer Name & Phone
   - Consulting Architect Name & Studio Email
   - Structural Engineer & Turnkey Contractor

---

## PART 3: HOW TO USE THIS DATA TO CLOSE ORDERS (Without Spamming)

Do not make the amateur mistake of loading 500 scraped phone numbers into an automatic WhatsApp sender. Meta will ban your number, and people will block you.

Instead, execute this **3-Step High-Return Workflow**:

```
THE SCRAPED LEAD CONVERSION WORKFLOW

Step 1: Physical Courier (Day 1)
└── Mail a luxury 4-page Material Finish Card to the scraped office address.
    (Contains 1 woodgrain laminate chip + 1 powder-coated steel piece + QR code)
    Cost: ₹30 per speed-post. 100% legal, bypasses all DND & email spam filters.

Step 2: LinkedIn Connection (Day 3)
└── Connect with the Principal Architect or Facilities Head:
    "Hi [Name], we couriered our 2026 Commercial Finish Card to your Bodakdev studio.
     Would love to share our AutoCAD modular workstation blocks."

Step 3: Studio Reception Follow-up Call (Day 5)
└── Call the official landline obtained from Google Maps:
    "Good morning. This is D'furn Modular Systems in Bodakdev. We dispatched our
     commercial finish palette to Ar. [Name] on Tuesday. Confirming it reached his
     desk, and checking if your studio has any active layouts requiring BOQ pricing?"
```

### Conversion Economics of Free Scraping:
- **Cost to Scrape 200 Architecture Studios**: **₹0.00**.
- **Cost to Speed-Post 50 Finish Cards**: **₹1,500** (50 × ₹30).
- **Expected Responses / QR Scans**: 12 to 18 studios (24% response rate due to physical sample).
- **Active BOQ Quotations Generated**: 4 to 6 projects.
- **Closed Manufacturing Contracts**: **1 to 2 orders** (Average value: ₹8 Lakhs to ₹20 Lakhs).
- **Return on Investment**: Over **500x ROI** on a ₹1,500 speed-post investment.
