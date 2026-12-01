# Original User Request

## Approved Task Prompt -- 2026-11-04T07:00:36Z

This is a single self-contained fix; keep it small and focused. Investigate and explain why leads with 0 points are assigned to Tier A with duplicate badges, and why 'Contact: None' displays when a phone number exists, then implement code fixes for both issues in dfurn-lead-engine.

Working directory: C:\Users\DELL\Documents\antigravity\dfurn-lead-engine
Integrity mode: development

Reference Context:
- Image 1: C:/Users/DELL/.gemini/antigravity/brain/b58e6961-ce56-4899-91b8-d3726fa0db02/.user_uploaded/media_1793775135621_e50e8fba.png (Shows Candidate Stream list where leads like 'Zenith Corporate Desking' and 'The Green Element Design Studio' display Tier A alongside 0 Pts, and duplicate 'Tier A' badge under the city).
- Image 2: C:/Users/DELL/.gemini/antigravity/brain/b58e6961-ce56-4899-91b8-d3726fa0db02/.user_uploaded/media_1793775135615_aac53d87.png (Shows Cockpit header where it prints 'Contact: None · City: Ahmedabad · Phone: +91 98981 23456').

## Requirements

### R1. Investigate and Fix Tier A Assignment and Duplicate Badges for 0 Pts Leads
Investigate and explain the root cause of why leads with 0 points are displayed as Tier A and show duplicate Tier A badges on candidate cards. Fix the tier assignment/calculation and rendering logic so that 0 Pts leads are not classified as Tier A and duplicate tier badges on the card are removed.

### R2. Investigate and Remove 'Contact: None' Display
Investigate and explain why 'Contact: None' is displayed in the Cockpit header when a phone number is present. Modify the header rendering to omit or hide 'Contact: None' when no contact person name is available, while keeping other details (such as City and Phone) intact.

### R3. Operational Constraints
The team must strictly adhere to the following rules:
- Do NOT run git commit
- Do NOT run git push
- Do NOT deploy to production
- Strictly zero em dashes in any code or text

## Verification Resources
- Use existing project test suites and direct verification in the repository (Next.js Turbopack build, checking on local dev server at http://localhost:3001).

## Acceptance Criteria

### Tier and Scoring Logic
- [ ] Root cause explanation is documented explaining why 0 Pts leads received Tier A and duplicate badges.
- [ ] Leads with 0 points no longer display as Tier A in the Candidate Stream list.
- [ ] Duplicate Tier A badges under the city name on candidate cards are eliminated.
- [ ] Scoring and tier assignment logic produces correct tiers consistent with lead points.

### Contact Information Display
- [ ] Root cause explanation is documented explaining why 'Contact: None' was rendered.
- [ ] 'Contact: None' is not rendered in the Cockpit header when contact person name is missing or null.
- [ ] Associated details (such as City and Phone number) continue to display correctly when present.

### Code and Safety Verification
- [ ] Project builds cleanly with Next.js Turbopack without TypeScript or build errors.
- [ ] No git commits or pushes have been executed.
- [ ] No deployments to production have been executed.
- [ ] No em dashes exist in any added or modified code or documentation.
