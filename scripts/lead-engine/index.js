#!/usr/bin/env node
/**
 * D'furn Modular Systems - 100% Online Specifier Lead Engine CLI
 * Fully native Node.js & Playwright scraper, auditor & scoring pipeline.
 * Zero Docker · Zero SaaS Fees · Zero Em Dashes.
 */

const { scrapeGoogleMaps } = require('./scraper');
const { auditStudiosBatch } = require('./auditor');
const { scoreAllLeads } = require('./scorer');
const { exportLeads } = require('./exporter');
const config = require('./config');

// Parse simple CLI arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    query: null,
    limit: 25,
    allAreas: false,
    skipAudit: false,
    prefix: 'specifiers'
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--query' && args[i + 1]) {
      options.query = args[i + 1];
      i++;
    } else if (args[i] === '--limit' && args[i + 1]) {
      options.limit = parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === '--all-areas') {
      options.allAreas = true;
    } else if (args[i] === '--skip-audit') {
      options.skipAudit = true;
    } else if (args[i] === '--prefix' && args[i + 1]) {
      options.prefix = args[i + 1];
      i++;
    }
  }

  return options;
}

async function runPipeline() {
  const options = parseArgs();

  console.log('================================================================');
  console.log("   D'FURN MODULAR SYSTEMS - 100% ONLINE SPECIFIER LEAD ENGINE   ");
  console.log('   Target: Commercial Interior Designers & Workplace Architects ');
  console.log('================================================================');

  const queries = options.allAreas
    ? config.defaultQueries
    : [options.query || config.defaultQueries[0]];

  console.log(`\nActive Search Queries (${queries.length}):`);
  queries.forEach((q, idx) => console.log(`  [${idx + 1}] ${q}`));
  console.log(`Target Limit per Query: ${options.limit}`);
  console.log(`Website Audit Enabled: ${!options.skipAudit}`);

  // STAGE 1: Discovery & Scraping
  let allScraped = [];
  for (const query of queries) {
    const results = await scrapeGoogleMaps(query, options.limit);
    allScraped = allScraped.concat(results);
  }

  // Deduplicate across queries
  const seen = new Set();
  const uniqueStudios = allScraped.filter(item => {
    const key = item.mapsUrl || item.studioName.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  console.log(`\n[DISCOVERY SUMMARY] Total unique studios discovered: ${uniqueStudios.length}`);

  if (uniqueStudios.length === 0) {
    console.log('[PIPELINE] No studios found. Exiting.');
    return;
  }

  // STAGE 2: Website Portfolio Auditing (Optional)
  let auditedStudios = uniqueStudios;
  if (!options.skipAudit) {
    auditedStudios = await auditStudiosBatch(uniqueStudios);
  } else {
    console.log('\n[AUDITOR] Skipping website audits (--skip-audit specified).');
  }

  // STAGE 3: Industrial 5D Lead Scoring & Tiering
  console.log('\n[SCORING] Calculating Industrial 5D Scores for all leads...');
  const scoredLeads = scoreAllLeads(auditedStudios);

  // STAGE 4: Display Performance Summary Table
  const tierCounts = { 'A+': 0, 'A': 0, 'B': 0, 'C': 0 };
  scoredLeads.forEach(l => {
    const tier = l.scoring ? l.scoring.leadTier : 'C';
    tierCounts[tier] = (tierCounts[tier] || 0) + 1;
  });

  console.log('\n================================================================');
  console.log('                   LEAD TIER BREAKDOWN                          ');
  console.log('================================================================');
  console.log(`  Tier A+ (Score 80-100 · VIP ABM Target)     : ${tierCounts['A+']} studios`);
  console.log(`  Tier A  (Score 65-79  · Direct Specifier)   : ${tierCounts['A']} studios`);
  console.log(`  Tier B  (Score 50-64  · Digital Nurture)    : ${tierCounts['B']} studios`);
  console.log(`  Tier C  (Score < 50   · Discard/Residential): ${tierCounts['C']} studios`);
  console.log('================================================================\n');

  console.log('Top Scored Commercial Leads:');
  scoredLeads.slice(0, 10).forEach((lead, i) => {
    const tier = lead.scoring.leadTier;
    const score = lead.scoring.compositeScore;
    const phone = lead.phone || 'N/A';
    const email = (lead.audit && lead.audit.email) || 'N/A';
    const fit = (lead.audit && lead.audit.commercialFit) || 'N/A';
    console.log(`[#${i + 1}] [Tier ${tier} · ${score} pts] ${lead.studioName}`);
    console.log(`     Fit: ${fit} | Phone: ${phone} | Email: ${email}`);
    console.log(`     Action: ${lead.scoring.recommendedAction}`);
  });

  // STAGE 5: Export to CSV and JSON
  const files = exportLeads(scoredLeads, options.prefix);

  console.log('\n================================================================');
  console.log('  PIPELINE EXECUTION COMPLETE');
  console.log(`  Output CSV:  ${files.csvPath}`);
  console.log(`  Output JSON: ${files.jsonPath}`);
  console.log('================================================================\n');
}

// Run the pipeline
runPipeline().catch(err => {
  console.error('\n[FATAL ERROR] Pipeline execution failed:', err);
  process.exit(1);
});
