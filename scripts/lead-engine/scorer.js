/**
 * D'furn Lead Engine - Industrial 5D Lead Scoring & Tiering Engine
 * Evaluates contract modular furniture readiness across 5 dimensions.
 * Strictly zero em dashes.
 */

const config = require('./config');

/**
 * Calculates the 5D Industrial Lead Score for an audited studio lead.
 * @param {Object} lead Audited studio object
 * @returns {Object} Score breakdown, composite score (0-100), and assigned lead tier
 */
function scoreLead(lead) {
  const audit = lead.audit || {};
  const weights = config.scoringWeights;

  // 1. Commercial Fit Dimension (25% weight)
  let fitScore = 40;
  const fit = audit.commercialFit || '';
  if (fit === 'Commercial Workplace Specialist') {
    fitScore = 100;
  } else if (fit === 'Turnkey Commercial') {
    fitScore = 85;
  } else if (fit === 'Mixed Commercial & Residential') {
    fitScore = 60;
  } else if (fit === 'General Interior Studio') {
    fitScore = 45;
  } else if (fit === 'Pure Residential') {
    fitScore = 0; // Immediate disqualification
  } else if (!lead.website) {
    fitScore = 35;
  }

  // 2. Project Scale & Market Presence (30% weight)
  let scaleScore = 40;
  const reviews = lead.reviewsCount || 0;
  const rating = lead.rating || 0;

  if (reviews >= 50 && rating >= 4.5) {
    scaleScore = 100;
  } else if (reviews >= 20) {
    scaleScore = 85;
  } else if (reviews >= 8) {
    scaleScore = 65;
  } else if (reviews >= 1) {
    scaleScore = 45;
  } else {
    scaleScore = 30;
  }

  // 3. Specifier Authority & Decision-Maker Access (20% weight)
  let authorityScore = 30;
  const hasEmail = Boolean(audit.email);
  const hasPrincipal = Boolean(audit.principalArchitect);
  const hasPhone = Boolean(lead.phone);

  if (hasEmail && hasPrincipal) {
    authorityScore = 100;
  } else if (hasEmail || hasPrincipal) {
    authorityScore = 75;
  } else if (hasPhone) {
    authorityScore = 55;
  } else {
    authorityScore = 20;
  }

  // 4. Drawing Readiness & Fit-Out Maturity (15% weight)
  let readinessScore = 50;
  const commKeywords = audit.commercialKeywordsFound || [];
  const hasTurnkey = commKeywords.includes('turnkey') || commKeywords.includes('fitout') || commKeywords.includes('fit-out');
  const hasWorkstation = commKeywords.includes('workstation') || commKeywords.includes('modular furniture');

  if (hasTurnkey && hasWorkstation) {
    readinessScore = 95;
  } else if (hasTurnkey || hasWorkstation) {
    readinessScore = 80;
  } else if (commKeywords.length >= 2) {
    readinessScore = 65;
  } else {
    readinessScore = 40;
  }

  // 5. Digital Responsiveness & Modern Workflow (10% weight)
  let digitalScore = 40;
  if (audit.hasWebsite && audit.linkedInUrl) {
    digitalScore = 100;
  } else if (audit.hasWebsite && audit.pageTitle) {
    digitalScore = 75;
  } else if (lead.website) {
    digitalScore = 60;
  } else {
    digitalScore = 30;
  }

  // Calculate composite score
  const compositeScore = Math.round(
    (fitScore * weights.commercialFit) +
    (scaleScore * weights.projectScale) +
    (authorityScore * weights.specifierAuthority) +
    (readinessScore * weights.drawingReadiness) +
    (digitalScore * weights.digitalResponsiveness)
  );

  // Assign Lead Tier
  let leadTier = 'C';
  let recommendedAction = 'Nurture Queue / General Catalog';

  if (fitScore === 0) {
    leadTier = 'C';
    recommendedAction = 'Discard (Pure Residential / Kitchens)';
  } else if (compositeScore >= 80) {
    leadTier = 'A+';
    recommendedAction = '1-to-1 LinkedIn ABM + Personal Director Email + 24h BOQ Offer';
  } else if (compositeScore >= 65) {
    leadTier = 'A';
    recommendedAction = '1-to-1 Corporate Email + CAD/BIM Library Invitation';
  } else if (compositeScore >= 50) {
    leadTier = 'B';
    recommendedAction = 'Automated Digital CAD Pack Delivery';
  } else {
    leadTier = 'C';
    recommendedAction = 'Long-Term Digital Newsletter';
  }

  return {
    compositeScore,
    leadTier,
    recommendedAction,
    dimensions: {
      commercialFit: { score: fitScore, weight: weights.commercialFit },
      projectScale: { score: scaleScore, weight: weights.projectScale },
      specifierAuthority: { score: authorityScore, weight: weights.specifierAuthority },
      drawingReadiness: { score: readinessScore, weight: weights.drawingReadiness },
      digitalResponsiveness: { score: digitalScore, weight: weights.digitalResponsiveness }
    }
  };
}

/**
 * Scores an array of audited studio leads.
 * @param {Array<Object>} leads
 * @returns {Array<Object>}
 */
function scoreAllLeads(leads) {
  return leads.map(lead => {
    const scoring = scoreLead(lead);
    return {
      ...lead,
      scoring
    };
  }).sort((a, b) => b.scoring.compositeScore - a.scoring.compositeScore);
}

module.exports = { scoreLead, scoreAllLeads };
