/**
 * D'furn Specifier Lead Engine - Configuration & Micro-Grid Queries
 * Strictly zero em dashes in code and output.
 */

module.exports = {
  // Default search queries for Ahmedabad & GIFT City commercial corridors
  defaultQueries: [
    'commercial interior designers Bodakdev Ahmedabad',
    'workplace architects Sindhu Bhavan Road Ahmedabad',
    'corporate interior designers SG Highway Ahmedabad',
    'commercial architects GIFT City Gandhinagar',
    'turnkey office interior designers Prahlad Nagar Ahmedabad'
  ],

  // Scraping parameters
  scraper: {
    browserChannel: 'msedge',
    viewport: { width: 1280, height: 900 },
    scrollCount: 4,
    scrollStepDelayMs: 1500,
    pageTimeoutMs: 35000,
    listingClickDelayMs: 1500
  },

  // Website auditing parameters
  auditor: {
    timeoutMs: 12000,
    maxConcurrent: 3,
    commercialKeywords: [
      'commercial', 'workplace', 'office', 'corporate', 'turnkey',
      'workstation', 'conference', 'boardroom', 'cafeteria', 'breakout',
      'acoustic', 'it park', 'co-working', 'reception', 'fitout', 'fit-out',
      'b2b', 'flooring', 'modular furniture', 'linear desking'
    ],
    residentialKeywords: [
      'kitchen', 'modular kitchen', 'bedroom', 'living room', '2bhk',
      '3bhk', '4bhk', 'villa', 'bungalow', 'home decor', 'residence',
      'residential interior', 'wardrobe', 'pooja room'
    ]
  },

  // Scoring weights (Industrial 5D Model)
  scoringWeights: {
    commercialFit: 0.25,
    projectScale: 0.30,
    specifierAuthority: 0.20,
    drawingReadiness: 0.15,
    digitalResponsiveness: 0.10
  }
};
