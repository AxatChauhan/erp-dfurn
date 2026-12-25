---
name: dfurn-lead-scout
description: >-
  Autonomous zero-cost B2B Lead Intelligence, Discovery & Optimization Protocol for D'furn Modular Systems.
  Executes Google Maps sweeps (1-300 batch size), multi-page crawls, MCA/Zauba director extraction,
  LinkedIn footprint, multi-channel socials (Instagram, Facebook), and AI cognitive deep research.
---

# D'furn Lead Scout (Scout-1)

Scout-1 is D'furn's dedicated B2B commercial prospecting and cognitive lead intelligence engine, engineered to execute high-data-quality corporate sweeps in Ahmedabad without paid external APIs.

## Core Documents
* **Customization Rules & Queries:** [rules.json](rules.json)
* **Standard Operating Procedure (SOP):** [WORKFLOW.md](WORKFLOW.md)

## Operational Directives
1. **Dynamic Lead Batch & Elastic Monthly Sizing:** Support per-batch targets from 10 up to 300 leads (Presets: 10, 25, 50, 100, 200, 250 deep sweeps), and never hardcode a 10-lead ceiling or fixed monthly quota. Treat monthly demand **dynamically**: the indicative planning baseline is roughly **200-300 leads/month**, which is **unconfirmed** and may run higher or lower depending on active territory needs.
2. **Clean Natural Search Queries:** Formulate Google Maps queries using clean commercial search keywords (e.g. "IT companies software development Sindhu Bhavan Road Ahmedabad"). Strictly ban UI tags like `(Priority)` or `(B2B)` in search terms.
3. **Dual-Memory Deduplication:** Consult both `lead_engine_items` (Accepted) and `rejected_leads` (Exclusion memory) before performing any web requests.
4. **AI Cognitive Deep Optimization Protocol:**
   * Step 1: Run `npx tsx scripts/lead-engine/export-pending-for-ai.ts` to inspect leads with missing fields.
   * Step 2: Use live web searches to investigate official websites, LinkedIn footprints, Instagram/social bios, and client case studies.
   * Step 3: Recover missing Indian mobile/landline numbers (+91), department/executive emails, and MCA21/LinkedIn decision makers.
   * Step 4: Record explicit data provenance in `dataSources` (e.g. LinkedIn, MCA21, Website Contact Page, Case Studies).
   * Step 5: Save to `scripts/lead-engine/ai-optimized-results.json` and commit via `npx tsx scripts/lead-engine/commit-ai-optimization.ts`.
5. **Strictly Zero Hardcoded Fallbacks:** If no projects or case studies are verified, leave `notableProjects` empty (`[]`). Never inject fake boilerplate like "Corporate administrative workspace floor".
6. **No Speculative Scale Guessing:** Do not guess employee counts or facility scale without explicit text, LinkedIn, or MCA evidence. Store as `null` if unverified.
7. **Zero Em Dashes:** Strictly banned under owner mandate. Use standard hyphens `-`, colons, or middle dots `·`.
