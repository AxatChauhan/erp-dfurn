/**
 * D'furn Lead Engine - CSV and JSON Data Exporter
 * Strictly zero em dashes.
 */

const fs = require('fs');
const path = require('path');

/**
 * Escapes fields for CSV format.
 * @param {string|number|null} field
 * @returns {string}
 */
function escapeCsv(field) {
  if (field === null || field === undefined) return '""';
  const str = String(field).replace(/"/g, '""').replace(/\r?\n/g, ' ');
  return `"${str}"`;
}

/**
 * Exports scored leads to both JSON and CSV files.
 * @param {Array<Object>} scoredLeads
 * @param {string} filenamePrefix (e.g. "bodakdev-architects")
 * @returns {Object} Paths to generated files
 */
function exportLeads(scoredLeads, filenamePrefix = 'leads') {
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const baseName = `${filenamePrefix}_${timestamp}`;

  // 1. Export JSON
  const jsonPath = path.join(outputDir, `${baseName}.json`);
  fs.writeFileSync(jsonPath, JSON.stringify(scoredLeads, null, 2), 'utf8');

  // 2. Export CSV
  const csvHeaders = [
    'Studio Name',
    'Lead Tier',
    '5D Score',
    'Commercial Fit',
    'Principal Architect',
    'Phone',
    'Email',
    'Website',
    'LinkedIn',
    'Address',
    'Rating',
    'Reviews Count',
    'Recommended Action',
    'Commercial Tags',
    'Search Query',
    'Google Maps URL',
    'Scraped At'
  ];

  const csvRows = scoredLeads.map(lead => {
    const audit = lead.audit || {};
    const scoring = lead.scoring || {};

    return [
      escapeCsv(lead.studioName),
      escapeCsv(scoring.leadTier || 'C'),
      escapeCsv(scoring.compositeScore || 0),
      escapeCsv(audit.commercialFit || 'Unknown'),
      escapeCsv(audit.principalArchitect || ''),
      escapeCsv(lead.phone || ''),
      escapeCsv(audit.email || ''),
      escapeCsv(lead.website || ''),
      escapeCsv(audit.linkedInUrl || ''),
      escapeCsv(lead.addressSnippet || ''),
      escapeCsv(lead.rating || ''),
      escapeCsv(lead.reviewsCount || 0),
      escapeCsv(scoring.recommendedAction || ''),
      escapeCsv((audit.commercialKeywordsFound || []).join(', ')),
      escapeCsv(lead.searchQuery || ''),
      escapeCsv(lead.mapsUrl || ''),
      escapeCsv(lead.scrapedAt || '')
    ].join(',');
  });

  const csvContent = [csvHeaders.join(','), ...csvRows].join('\r\n');
  const csvPath = path.join(outputDir, `${baseName}.csv`);
  fs.writeFileSync(csvPath, csvContent, 'utf8');

  console.log(`\n[EXPORTER] Successfully exported ${scoredLeads.length} leads:`);
  console.log(`  JSON: ${jsonPath}`);
  console.log(`  CSV:  ${csvPath}`);

  return { jsonPath, csvPath };
}

module.exports = { exportLeads };
