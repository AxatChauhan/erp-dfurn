---
name: dfurn-ui-engineering
description: >-
  Modern UI engineering, design system standards, and tactile micro-interaction
  guide for D'furn Modular Systems ERP. Enforces floating island lists, 0ms instant
  modal scaffolding, milestone wizards, and the locked 5-color palette.
---

# D'furn ERP UI Engineering & Design System Manual

This skill encodes the design engineering principles, visual component blueprints, and tactile micro-interaction standards for the **D'furn Modular Systems ERP** (`optimistic-carson`).

---

## 1. Design Engineering Philosophy

1. **Design for the Least Adaptive User**:
   - Zero tolerance for clutter, dense spreadsheet layouts, or confusing multi-column forms.
   - Every screen presents only the information essential for the immediate business task.
2. **Tactile Micro-Interactions, Zero Jitter**:
   - Every interactive element (buttons, tabs, table rows) must provide smooth, physics-informed visual feedback.
   - Elements must never shift the layout during hover, focus, or loading (Zero Cumulative Layout Shift / CLS).
3. **Strict 5-Color Brand Palette**:
   - Never invent arbitrary colors or use generic Tailwind defaults. Stick to the locked palette:

```
+-----------------------------------------------------------------------------------+
|                        D'FURN LOCKED 5-COLOR PALETTE                              |
+-------------------+--------------------+------------------------------------------+
| Color Name        | Hex Value          | Role & Allowed Usage                     |
+-------------------+--------------------+------------------------------------------+
| Brand Orange      | #FF7700            | Primary CTAs, action buttons, logo mark  |
| Active Black      | #000000            | Selected tabs, chips, toggles, indicators|
| Deep Graphite     | #333333            | High-contrast body text, primary borders |
| Warm Moonshell    | #F4F3ED / #FAF8F5  | Card backgrounds, page canvas, headers   |
| Clean White       | #FFFFFF            | Card bodies, modal surfaces, inputs      |
+-------------------+--------------------+------------------------------------------+
| Status Tri-State: Green (#27AE60) Done | Orange (#FF7700) In-Progress | Red (#E74C3C) Error|
+-----------------------------------------------------------------------------------+
```

---

## 2. Core Component Blueprints

### A. Floating Island Table Rows (The 1+3+4 Pattern)

Used for table list elements across Clients, Enquiries, and Quotations:

```css
/* Table Header */
.eq-head {
  padding: 12px 20px;
  background: #FAF8F5;
  border-bottom: 1px solid #D8D3CB;
  border-radius: 12px 12px 0 0;
}

/* Data Rows - Default State */
.eq-row.eq-data {
  min-height: 52px;
  margin: 2px 8px;
  padding: 12px 12px;
  border-radius: 8px;
  border: 1px solid transparent;
  border-bottom: 1px solid #F0ECE4;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

.eq-row.eq-data:last-of-type {
  border-bottom-color: transparent;
}

/* Hover & Focus State: Option 1+3+4 Combo */
.eq-row.eq-data:hover {
  background: #F7F5F0;
  border-color: transparent;
  box-shadow: inset 3px 0 0 #000000, 0 1px 4px rgba(0, 0, 0, 0.04);
}

.eq-row.eq-data:hover .eq-no {
  color: var(--color-black);
}

.eq-row.eq-data:hover .eq-go {
  transform: translateX(3px);
  color: var(--color-black);
}

.eq-row.eq-data:focus-visible {
  outline: 2px solid var(--color-black);
  outline-offset: 1px;
}

.eq-go {
  font-size: 18px;
  color: #A39B8B;
  text-align: right;
  transition: transform 0.15s ease, color 0.15s ease;
}
```

* **Geometry Rule**: The `8px` side margin plus `12px` padding inside `.eq-data` equals exactly `20px`, perfectly aligning every column with `.eq-head` padding (`12px 20px`).

---

### B. Zero Floating Box (0ms Instant Modal Scaffolding)

When opening detail modals (`ClientDetailModal.tsx`, `QuotationDetailModal.tsx`):
1. **Synchronous 0ms Mount**: The modal backdrop, window container, header, entity avatar, navigation tabs, and close button render **immediately** (0ms) using cached or row-level prop data.
2. **No Full-Modal Spinners**: Never replace the modal shell with a centered loading spinner or floating box.
3. **Asynchronous Stream**: Heavy activity logs, relational job orders, and company statistics stream in via React Suspense or `fetchClientActivity` using subtle skeleton pulse bars (`.cdx-skeleton-pulse`).

---

### C. Milestone Stepper Wizards (`wizard-modal`)

For multi-field entity creation (Clients, Quotations, Job Orders):
1. **Milestones**: Group fields into 3 to 4 sequential steps with a visual progress stepper (`Step 1 of 4`).
2. **Pill Buttons for Choices**: Any fixed choice with $\le 5$ options (e.g. B2B / B2C, Yes / No, Payment terms) must use horizontal pill buttons (`pillToggle`), never `<select>` dropdowns.
3. **Explanations Behind "i"**: Never place standing instructional paragraphs on screen. Place detailed guidance behind an info icon popover (`UI.info`).
4. **Visual Hierarchy**: Company or client name leads in bold. Entity codes (e.g. `DF/C/B2B/00001`) sit faint and small beneath the name.

---

### D. 7-Segment Journey Bar (`.cdx-road`)

Displays the customer lifecycle visually across commercial modules:
- Segments: `Enquiry` -> `Quotation` -> `Negotiation` -> `Order` -> `Production` -> `Dispatch` -> `Delivered`.
- Passed stages render in solid dark charcoal; the current active stage renders with a black ring; future stages remain muted.

---

## 3. High-Performance Frontend Ergonomics

1. **Non-Blocking Search**:
   - Always wrap client-side table filter search inputs in `React.useDeferredValue(searchQuery)`.
   - Keeps typing response at 120fps even with 500+ records in the table.
2. **Hover-Prefetching**:
   - Table rows must include `onMouseEnter={() => prefetchActivity(row.id)}` to cache heavy relational activity before the user even clicks the row, ensuring instantaneous modal display.
3. **Dynamic Code Splitting**:
   - Heavy modal components must be loaded dynamically using `next/dynamic({ ssr: false })` to keep initial route bundle sizes minimal.
4. **CSS Container Queries**:
   - Use `@container` on card parents so reusable widgets respond to their allocated container width rather than the screen viewport.

---

## 4. Locked Formatting Mandates

1. **Active State Color**: Strictly Black (`#000000`). Never use orange or blue for active tabs, toggles, or selected chips.
2. **Dimension Representation**: Strictly `L 1400 × B 700 × H 750 mm`. Always use `B` for Breadth, never `W` for Width.
3. **Currency & Numbers**: Strictly Indian currency formatting (`₹`, Lakhs, Crores).
4. **Local Only**: All code, styles, and assets must stay strictly on the local machine (never run `git push`).
