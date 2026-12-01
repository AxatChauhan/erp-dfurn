/**
 * D'furn Lead Engine - Industrial 5D Lead Scoring & Tiering
 * Strictly zero em dashes.
 */

import { EnrichmentResult } from './enricher';

export interface ScoredLeadOutput {
  qualityScore: number;
  leadTier: 'A+' | 'A' | 'B' | 'C';
}

export function computeLeadScore(
  enrichment: EnrichmentResult,
  rating: number = 0,
  reviewCount: number = 0,
  hasWebsite: boolean = false,
  category?: string
): ScoredLeadOutput {
  let score = 0;

  // 1. Commercial Fit (30 pts)
  if (enrichment.commercialFit === 'COMMERCIAL_EXCLUSIVE') {
    score += 30;
  } else if (enrichment.commercialFit === 'MIXED') {
    score += 18;
  } else {
    score += 5;
  }

  // 2. Decision Maker Identified (25 pts)
  if (enrichment.contactPerson) {
    score += 25;
  }

  // 3. Contact Channels Completeness (25 pts)
  if (enrichment.whatsappPhone) {
    score += 10;
  } else if (enrichment.phone) {
    score += 5;
  }

  if (enrichment.email) {
    score += 10;
  }

  if (enrichment.socialLinks.linkedin || enrichment.socialLinks.instagram) {
    score += 5;
  }

  // 4. Digital Presence & Market Reputation (20 pts)
  if (hasWebsite) {
    score += 5;
  }

  if (rating >= 4.5) {
    score += 8;
  } else if (rating >= 4.0) {
    score += 5;
  } else if (rating > 0) {
    score += 2;
  }

  if (reviewCount >= 25) {
    score += 7;
  } else if (reviewCount >= 10) {
    score += 4;
  } else if (reviewCount > 0) {
    score += 2;
  }

  // 5. Verified B2B Signals (GSTIN / Active Hiring Expansion) + Corporate/IT Target Priority
  if (enrichment.gstin) score += 5;
  if (enrichment.hiringDetected) score += 8;
  if (category === 'CORPORATE_OFFICE' || category === 'IT_TECH') score += 8;

  const qualityScore = Math.min(100, Math.max(0, score));

  let leadTier: 'A+' | 'A' | 'B' | 'C' = 'C';
  if (qualityScore >= 80) {
    leadTier = 'A+';
  } else if (qualityScore >= 65) {
    leadTier = 'A';
  } else if (qualityScore >= 50) {
    leadTier = 'B';
  }

  return { qualityScore, leadTier };
}
