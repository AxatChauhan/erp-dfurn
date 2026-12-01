---
name: dfurn-testing
description: >-
  Standardized testing guide for D'furn Modular Systems ERP. Covers Playwright
  E2E browser testing, fast Node.js native unit/integration tests (node:test),
  commercial calculation QA (GST, Indian currency words, CBM), and accessibility checks.
---

# D'furn ERP Testing & QA Engineering Manual

This skill governs testing strategy, automation patterns, and quality verification standards for the **D'furn Modular Systems ERP** (`optimistic-carson`).

---

## 1. Dual-Tier Testing Architecture

D'furn uses a high-velocity, dependency-light dual-tier testing setup:

```
+-----------------------------------------------------------------------------------+
|                        D'FURN DUAL-TIER TESTING PYRAMID                           |
+-----------------------------------------------------------------------------------+
| Tier 2: Playwright E2E Browser Testing (@playwright/test)                         |
|   - Multi-step modal wizards (QuickEnquiryWizardModal, ClientDetailModal)         |
|   - Real browser DOM, viewport responsiveness, keyboard navigation, tab switching |
+-----------------------------------------------------------------------------------+
| Tier 1: Fast Node.js Native Unit & Integration Tests (node:test)                  |
|   - Pure domain arithmetic (Gross -> Discount -> Charges -> GST 18% -> Total)     |
|   - Indian currency words converter, CBM volumetric math                          |
|   - Monotonic stage progression and database deletion guards                      |
+-----------------------------------------------------------------------------------+
```

### Test Execution Commands

```bash
# Run the complete fast Node.js test suite
npm test
# Or target individual suites:
node --test tests/tri-module-compliance.test.js
node --test tests/tri-module-e2e.test.js
node --test tests/heisenbyte-clients.test.js
node --test tests/cross-module-integrity.test.js

# Run Playwright E2E browser tests
npm run test:e2e
# Run with Playwright interactive UI
npm run test:e2e:ui
```

---

## 2. Tier 1: Pure Calculation QA Standards

When writing or updating test cases for business calculation engines, verify against these exact mathematical and domain rules:

### A. Quotation Calculation Order
$$\text{Gross Total} \longrightarrow \text{Overall Discount} \longrightarrow \text{Discounted} + \text{Charges} + \text{GST (18\%)} \longrightarrow \text{Grand Total}$$
- Line discounts apply to individual line items.
- Overall discount applies to the Gross Total before Additional Charges and GST.
- GST (18%) applies to (Discounted Gross + Additional Charges). Never apply GST before discounts.

### B. Indian Currency Words & Notation
- Numbers must format in Indian currency standard: Lakhs and Crores (e.g. `₹ 14,50,000`).
- Word generation must output Indian denomination words (e.g. `Fourteen Lakh Fifty Thousand Rupees Only`). Never use Million or Billion.

### C. CBM Volumetric Calculations
- Formula: `(Length × Breadth × Height in mm) / 1,000,000,000 = CBM`.
- Dimensions must strictly use `L × B × H mm` notation. Always `B` for Breadth, never `W`.

### D. Monotonic Stage Progression
- Enquiries follow high-water mark stages: `New` -> `Qualified` -> `Quoted` -> `Converted`.
- A cancellation or loss (`outcome: "Lost"`) must preserve the highest reached `stage` to accurately measure conversion funnel metrics.

### E. Deletion Blocker Guards
- Clients or Enquiries with linked Job Orders, Quotations, or active Communications must return `409 Conflict` and block deletion.

---

## 3. Tier 2: Playwright E2E Best Practices

### A. Strict Rules (Banned Anti-Patterns)
1. **Never use `page.waitForTimeout()`**:
   - Arbitrary sleeps cause flaky tests in CI and slow down local testing.
   - Use web-first auto-waiting assertions instead.
2. **Never use generic CSS classes or XPath**:
   - Do not query via `page.locator('.btn-primary')` or `//div[text()='Submit']`.
   - Use user-facing semantic locators (`getByRole`, `getByLabel`, `getByText`).
3. **Never test implementation state**:
   - Do not inspect internal React state or component properties. Assert only on visible text, ARIA attributes, and DOM mutations.

### B. Standard Locator Patterns

```typescript
// 1. Buttons & Interactive Controls
const saveButton = page.getByRole('button', { name: 'Save Changes' });
const closeButton = page.getByRole('button', { name: 'Close' });

// 2. Form Inputs by Label
const clientNameInput = page.getByLabel('Client Name');
const phoneInput = page.getByLabel('Phone');

// 3. Modals and Dialogs
const modal = page.getByRole('dialog');
await expect(modal).toBeVisible();

// 4. Tables and Rows
const table = page.getByRole('table');
const targetRow = page.getByRole('row', { name: /SpaceMatrix/i });
await targetRow.click();
```

### C. Testing Multi-Step Milestone Wizards

When testing stepped creation wizards (`QuickEnquiryWizardModal.tsx`, `ClientCreationWizard.tsx`):
1. **Step Progression**: Assert the active step indicator updates (`Step 1 of 4` -> `Step 2 of 4`).
2. **Validation Gates**: Attempting to click "Next" with missing required fields must show an inline validation warning and remain on the current step.
3. **Pill Buttons**: Click horizontal pill buttons (`pillToggle`) by role and name (`page.getByRole('button', { name: 'B2B' })`).
4. **Completion**: Verify the final submission triggers the saving overlay and closes the modal cleanly.

---

## 4. Accessibility (A11y) & Keyboard Navigation QA

1. **Keyboard Trapping & Escape**:
   - When a modal opens, pressing `Tab` must cycle focus inside the modal.
   - Pressing `Escape` must close the modal without altering background scroll position.
2. **List Row Keyboard Interaction**:
   - Table rows (`.eq-data`) must have `tabIndex={0}` and activate via both `Enter` and `Space`.
3. **Focus Visibility**:
   - Active focused elements must show a high-contrast focus ring (`outline: 2px solid var(--color-black)` or `#FF7700`).
4. **Missing Details Tooltips**:
   - Tooltips (`.cl-warn-tip`) must be reachable via keyboard focus and contain `role="tooltip"`.

---

## 5. Pre-Commit Test Verification Protocol

Before declaring any feature or bugfix complete:
1. Run `npx tsc --noEmit` (Must pass with 0 errors).
2. Run `npm test` (All 25+ native integration tests must pass).
3. If modifying interactive UI flows or modals, run `npx playwright test tests/verify-enquiries-ui.js`.
4. Ensure all changes remain strictly local (never run `git push`).
