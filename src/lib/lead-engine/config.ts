/**
 * D'furn Lead Engine - Configuration & Micro-Grid Queries
 * Strictly zero em dashes in code, comments, and strings.
 */

export interface CategoryQueryConfig {
  label: string;
  searchKeyword: string;
  defaultQueries: string[];
  commercialKeywords: string[];
  discardKeywords: string[];
}

export const LEAD_CATEGORIES: Record<string, CategoryQueryConfig> = {
  TOWER_SWEEP: {
    label: 'Tower-by-Tower Tenant Sweep',
    searchKeyword: 'corporate offices business towers',
    defaultQueries: [
      'Safal Profitaire companies Prahlad Nagar Ahmedabad',
      'Pinnacle Business Park companies Prahlad Nagar Ahmedabad',
      'GIFT One tower offices GIFT City Gandhinagar',
      'Shapath IV offices SG Highway Ahmedabad',
      'Venus Atlantis Corporate Park companies Prahlad Nagar Ahmedabad',
      'Mondeal Heights offices SG Highway Ahmedabad',
      'Shilp Aaron Sindhu Bhavan Road offices Ahmedabad',
      'Westgate Business Bay Makarba offices Ahmedabad',
      'C.G. Road corporate IT offices Navrangpura Ahmedabad',
      'Ashram Road corporate offices Ahmedabad',
    ],
    commercialKeywords: [
      'corporate', 'office', 'tower', 'business park', 'suite', 'floor', 'workstations',
      'pvt ltd', 'llp', 'consultancy', 'technologies', 'associates',
    ],
    discardKeywords: [
      'parking', 'restaurant', 'cafe', 'salon', 'atm', 'residential',
    ],
  },
  CORPORATE_OFFICE: {
    label: 'Corporate Offices',
    searchKeyword: 'corporate offices',
    defaultQueries: [
      'corporate offices SG Highway Ahmedabad',
      'corporate headquarters Sindhu Bhavan Road Ahmedabad',
      'commercial business towers Prahlad Nagar Ahmedabad',
      'corporate offices GIFT City Gandhinagar',
      'multinational regional office Makarba Ahmedabad',
      'BPO KPO corporate office SG Highway Ahmedabad',
    ],
    commercialKeywords: [
      'corporate', 'headquarters', 'commercial', 'office', 'boardroom',
      'conference', 'director cabin', 'linear desking', 'reception', 'modular storage',
      'b2b', 'workstations', 'executive', 'pan-india', 'facilities', 'hr', 'admin',
    ],
    discardKeywords: [
      'residential', 'home decor', 'flat', 'apartment', 'villa', 'bungalow',
    ],
  },
  IT_TECH: {
    label: 'IT & SaaS Tech Hubs',
    searchKeyword: 'IT companies software development',
    defaultQueries: [
      'IT companies GIFT City Gandhinagar',
      'software development companies SG Highway Ahmedabad',
      'SaaS product companies Prahlad Nagar Ahmedabad',
      'tech companies Bodakdev Ahmedabad',
      'IT parks InfoCity Gandhinagar',
      'fintech IT companies Sindhu Bhavan Road Ahmedabad',
    ],
    commercialKeywords: [
      'software', 'it services', 'tech park', 'workstations', 'linear desking',
      'acoustic booths', 'breakout area', 'meeting pods', 'cafeteria', 'server room',
      'development center', 'offshore', 'bpo', 'kpo', 'fintech',
    ],
    discardKeywords: [
      'computer repair', 'used laptops', 'retail shop', 'residential',
    ],
  },
  INDUSTRIAL_FACTORY: {
    label: 'GIDC Factories & Plants',
    searchKeyword: 'manufacturing plants industrial factories',
    defaultQueries: [
      'manufacturing plant industrial company Sanand GIDC',
      'pharmaceutical engineering factory Changodar GIDC Ahmedabad',
      'chemical manufacturing company Vatva GIDC Ahmedabad',
      'industrial manufacturing unit Naroda GIDC Ahmedabad',
    ],
    commercialKeywords: [
      'manufacturing', 'factory', 'plant', 'gidc', 'industrial', 'pharma',
      'engineering', 'packaging', 'unit', 'warehouse', 'export', 'iso', 'lockers', 'canteen',
    ],
    discardKeywords: [
      'retail shop', 'hardware store', 'cycle store', 'residential',
    ],
  },
  EDU_INSTITUTE: {
    label: 'Institutes & Hostels',
    searchKeyword: 'colleges educational institutes',
    defaultQueries: [
      'private university college campus SG Highway Ahmedabad',
      'coaching institute corporate office Navrangpura Ahmedabad',
      'corporate hostel accommodation Gandhinagar Infocity',
    ],
    commercialKeywords: [
      'campus', 'college', 'university', 'institute', 'hostel', 'academy',
      'student', 'auditorium', 'library', 'study', 'laboratory', 'dormitory',
    ],
    discardKeywords: [
      'hotel booking', 'resort', 'daily rent', 'kirana',
    ],
  },
  HEALTHCARE_LAB: {
    label: 'Hospitals & Pathology Labs',
    searchKeyword: 'hospitals pathology laboratories',
    defaultQueries: [
      'multi speciality hospital SG Highway Ahmedabad',
      'diagnostic pathology laboratory Prahlad Nagar Ahmedabad',
      'clinical research organization Bodakdev Ahmedabad',
    ],
    commercialKeywords: [
      'hospital', 'clinical', 'pathology', 'diagnostic', 'laboratory', 'healthcare',
      'medical', 'research', 'pharma', 'nabl', 'nabh',
    ],
    discardKeywords: [
      'medical store', 'chemist shop', 'beauty parlour', 'salon',
    ],
  },
  COWORKING: {
    label: 'Co-working & Managed Spaces',
    searchKeyword: 'coworking spaces managed offices',
    defaultQueries: [
      'coworking spaces SG Highway Ahmedabad',
      'managed office spaces GIFT City Gandhinagar',
      'shared office spaces Bodakdev Ahmedabad',
      'coworking space Sindhu Bhavan Road Ahmedabad',
      'flexible workspace Prahlad Nagar Ahmedabad',
    ],
    commercialKeywords: [
      'coworking', 'shared office', 'managed space', 'hot desk', 'dedicated desk',
      'private cabins', 'meeting rooms', 'enterprise office', 'flex workspace',
      'turnkey fitout', 'modular furniture',
    ],
    discardKeywords: [
      'virtual office only', 'meeting room hourly rental only',
    ],
  },
  ARCHITECT: {
    label: 'Commercial Architects (B2B)',
    searchKeyword: 'commercial interior designers workplace architects',
    defaultQueries: [
      'commercial interior designers Bodakdev Ahmedabad',
      'workplace architects Sindhu Bhavan Road Ahmedabad',
      'corporate interior designers SG Highway Ahmedabad',
      'commercial architects GIFT City Gandhinagar',
      'turnkey office interior designers Prahlad Nagar Ahmedabad',
    ],
    commercialKeywords: [
      'commercial', 'workplace', 'office', 'corporate', 'turnkey',
      'workstation', 'conference', 'boardroom', 'cafeteria', 'breakout',
      'acoustic', 'it park', 'co-working', 'reception', 'fitout', 'fit-out',
      'b2b', 'modular furniture', 'linear desking',
    ],
    discardKeywords: [
      'kitchen', 'modular kitchen', 'bedroom', 'living room', '2bhk',
      '3bhk', '4bhk', 'villa', 'bungalow', 'home decor', 'residence',
      'residential interior', 'wardrobe', 'pooja room',
    ],
  },
  HOSTEL_PG: {
    label: 'Hostels & PG Living',
    searchKeyword: 'hostels PG accommodations',
    defaultQueries: [
      'student hostel accommodation Gandhinagar',
      'corporate working women hostel SG Highway Ahmedabad',
      'private student residence hostel Navrangpura Ahmedabad',
      'boys hostel pg accommodation Bopal Ahmedabad',
    ],
    commercialKeywords: [
      'hostel', 'pg accommodation', 'student living', 'bunk beds', 'dormitory', 'residence',
    ],
    discardKeywords: [
      'flat for rent', 'airbnb', 'broker', 'daily room rent',
    ],
  },
  HOTEL_HOSPITALITY: {
    label: 'Hotels & Hospitality',
    searchKeyword: 'hotels resorts banquet halls',
    defaultQueries: [
      'business hotel SG Highway Ahmedabad',
      'boutique hotel Ashram Road Ahmedabad',
      'serviced apartment hotel GIFT City Gandhinagar',
      'hotel banquet hall Sindhu Bhavan Road Ahmedabad',
    ],
    commercialKeywords: [
      'hotel', 'resort', 'guest rooms', 'suites', 'hospitality', 'banquet', 'boardroom',
    ],
    discardKeywords: [
      'restaurant only', 'cafe only', 'sweet shop', 'homestay private',
    ],
  },
};

export interface SegmentDefinition {
  id: string;
  name: string;
  shortLabel: string;
  icon: string;
  categoryKeys: string[];
  productTags: string[];
}

export const SEGMENT_DEFINITIONS: Record<string, SegmentDefinition> = {
  'COMM-WKSP': {
    id: 'COMM-WKSP',
    name: 'Workspaces (Corporate & IT)',
    shortLabel: 'Offices & IT',
    icon: 'Building2',
    categoryKeys: ['CORPORATE_OFFICE', 'IT_TECH', 'COWORKING', 'TOWER_SWEEP', 'ARCHITECT'],
    productTags: ['Linear Workstations', 'Cluster Pods', 'Executive Desks', 'Pedestals', 'Lockers'],
  },
  'COMM-EDUC': {
    id: 'COMM-EDUC',
    name: 'Educational Spaces (Schools & Colleges)',
    shortLabel: 'Schools & Institutes',
    icon: 'GraduationCap',
    categoryKeys: ['EDU_INSTITUTE'],
    productTags: ['Student Desks', 'Library Book Racks', 'Auditorium Chairs', 'Teacher Desks', 'Podiums'],
  },
  'COMM-HOSP': {
    id: 'COMM-HOSP',
    name: 'Healthcare & Labs (Hospitals & Pathology)',
    shortLabel: 'Hospitals & Labs',
    icon: 'Stethoscope',
    categoryKeys: ['HEALTHCARE_LAB'],
    productTags: ['Doctor Consultation Desks', 'Waiting Area Seating', 'Nurse Stations', 'Lab Benches'],
  },
  'COMM-IND': {
    id: 'COMM-IND',
    name: 'Industrial Plants (GIDC Factories)',
    shortLabel: 'GIDC Factories',
    icon: 'Factory',
    categoryKeys: ['INDUSTRIAL_FACTORY'],
    productTags: ['Heavy-Gauge Staff Lockers', 'Canteen Tables with Stools', 'Shift Supervisor Desks'],
  },
  'COMM-HOST': {
    id: 'COMM-HOST',
    name: 'Hostels & PG Living',
    shortLabel: 'Hostels & PG',
    icon: 'Bed',
    categoryKeys: ['HOSTEL_PG'],
    productTags: ['Commercial Bunk Beds', 'Single Study Tables', '2-Door Metal Wardrobes'],
  },
  'HOSP-FURN': {
    id: 'HOSP-FURN',
    name: 'Hospitality (Hotels & Resorts)',
    shortLabel: 'Hotels & Resorts',
    icon: 'Hotel',
    categoryKeys: ['HOTEL_HOSPITALITY'],
    productTags: ['Bed Bases', 'Luggage Racks', 'Media Panels', 'Night Stands', 'Leisure Chairs'],
  },
};

export function getCategoryConfig(input: string): { key: string; config: CategoryQueryConfig } {
  if (LEAD_CATEGORIES[input]) {
    return { key: input, config: LEAD_CATEGORIES[input] };
  }
  for (const [k, v] of Object.entries(LEAD_CATEGORIES)) {
    if (v.label.toLowerCase() === input.toLowerCase() || v.label.toLowerCase().includes(input.toLowerCase())) {
      return { key: k, config: v };
    }
  }
  return { key: 'CORPORATE_OFFICE', config: LEAD_CATEGORIES.CORPORATE_OFFICE };
}

export function getSegmentForCategory(categoryInput: string): string {
  const resolved = getCategoryConfig(categoryInput).key;
  for (const [segId, seg] of Object.entries(SEGMENT_DEFINITIONS)) {
    if (seg.categoryKeys.includes(resolved)) return segId;
  }
  if (SEGMENT_DEFINITIONS[categoryInput]) return categoryInput;
  return 'COMM-WKSP';
}

export const ZONES = [
  'Bodakdev',
  'Sindhu Bhavan Road',
  'SG Highway',
  'GIFT City',
  'InfoCity Gandhinagar',
  'Prahlad Nagar',
  'Thaltej & Makarba',
  'C.G. Road Corporate Towers',
  'Ashram Road Commercial Hub',
  'Sindhu Bhavan Road Towers',
  'Sanand GIDC',
  'Changodar GIDC',
  'Vatva GIDC',
  'Naroda GIDC',
];

export const SCRAPER_CONFIG = {
  viewport: { width: 1280, height: 900 },
  pageTimeoutMs: 35000,
  auditTimeoutMs: 12000,
  maxAuditsParallel: 4,
  scrollStepDelayMs: 1200,
};

// Direct WhatsApp chat helper (no automated sales scripts)
export function getWhatsAppBrandIntroMessage(_companyName: string, _contactPerson?: string | null): string {
  return '';
}
