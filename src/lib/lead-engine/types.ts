/**
 * D'furn Lead Scout (Scout-1) - Type Definitions
 * Strictly zero em dashes in code, comments, and strings.
 */

export interface DiscoveredCandidate {
  companyName: string;
  mapsUrl: string;
  address: string | null;
  phone: string | null;
  website: string | null;
  category?: string | null;
  operatingStatus?: string | null;
  coordinates?: { lat: number; lng: number } | null;
}

export interface RawHarvestDossier {
  candidate: DiscoveredCandidate;
  websitePages: Array<{
    path: string;
    text: string;
    telLinks: string[];
    mailtoLinks: string[];
    whatsAppLinks: string[];
    linkedInLinks?: string[];
  }>;
  legalEntityName?: string | null;
  linkedinUrls?: string[];
  socialUrls?: {
    instagram?: string;
    facebook?: string;
    youtube?: string;
    twitter?: string;
  };
  mcaSnippetText?: string | null;
  mcaIntelData?: McaIntelSummary | null;
  mcaDirectors?: Array<{ name: string; din: string }>;
  linkedInSnippetText?: string | null;
  publicSearchText?: string | null;
}

export interface MultiTouchAuditRecord {
  touchpointsCompleted: string[];
  mapsStep: {
    found: boolean;
    brandName: string;
    address: string | null;
    phone: string | null;
    hasWebsite: boolean;
  };
  websiteStep: {
    crawled: boolean;
    pagesCount: number;
    legalEntityName: string | null;
    emailsCount: number;
    phonesCount: number;
    linkedInFound: boolean;
  };
  mcaStep: {
    queriedEntity: string;
    cin: string | null;
    status: string | null;
    paidUpCapital?: string | null;
    registeredDirectorsCount: number;
    reconciledDirectorsCount: number;
  };
  linkedInStep: {
    companyUrl: string | null;
    executiveProfilesCount: number;
  };
  reconciliationSummary: string;
}

export interface LabeledContactPhone {
  number: string;
  label: string;
  type: 'MOBILE' | 'LANDLINE' | 'WHATSAPP' | 'UNKNOWN';
  source: string;
  isVerifiedDirect: boolean;
}

export interface LabeledContactEmail {
  email: string;
  source: string;
  label: string;
}

export interface DecisionMakerEntry {
  name: string;
  legalName?: string;
  title: string;
  din?: string | null;
  department?: string | null;
  source: string;
  verifiedSources?: string[];
  isPrimary: boolean;
  verifiedDirectPhone?: string | null;
  email?: string | null;
  linkedinUrl?: string | null;
}

export interface PrimaryDecisionMakerSummary {
  name: string;
  legalName?: string;
  title: string;
  din?: string | null;
  phone: string | null;
  isDirectVerified: boolean;
  verifiedSources?: string[];
  badgeLabel: string;
}

export interface McaIntelSummary {
  cin?: string | null;
  legalEntityName?: string | null;
  companyAgeYears?: number | null;
  incorporationDate?: string | null;
  paidUpCapital?: string | null;
  authorizedCapital?: string | null;
  rocOffice?: string | null;
  industry?: string | null;
  subCategory?: string | null;
  classOfCompany?: string | null;
  lastBalanceSheet?: string | null;
  rocEmail?: string | null;
  status?: string | null;
  sourceUrl?: string | null;
}

export interface LinkedInIntelSummary {
  companyUrl?: string | null;
  vanityName?: string | null;
  employeeRange?: string | null;
  executiveProfiles?: Array<{
    name: string;
    profileUrl: string;
    title?: string;
  }>;
  verifiedPresence: boolean;
}

export interface SocialProfilesSummary {
  instagram?: { url: string; handle?: string | null };
  facebook?: { url: string; page?: string | null };
  youtube?: { url: string; channel?: string | null };
  twitter?: { url: string; handle?: string | null };
}

export interface LeadSocialLinks {
  linkedin?: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  twitter?: string;
  website?: string;
  legalEntityName?: string;
  mcaIntel?: McaIntelSummary;
  linkedInIntel?: LinkedInIntelSummary;
  socialProfiles?: SocialProfilesSummary;
  pitchHook?: string;
  gstin?: string;
  hiring?: boolean;
}

export interface AnalyzedLeadResult {
  companyName: string;
  normalizedName: string;
  category: string;
  commercialFit: 'COMMERCIAL_EXCLUSIVE' | 'MIXED' | 'RESIDENTIAL_ONLY';
  qualityScore: number;
  leadTier: 'A+' | 'A' | 'B';
  icpVerdictReason: string;
  
  phone: string | null;
  whatsappPhone: string | null;
  email: string | null;
  address: string | null;
  city: string;
  website: string | null;
  mapsUrl: string | null;

  allLabeledPhones: LabeledContactPhone[];
  allEmails: LabeledContactEmail[];
  decisionMakers: DecisionMakerEntry[];
  primaryDecisionMaker: PrimaryDecisionMakerSummary | null;
  mcaIntel: McaIntelSummary | null;

  pitchHook: string;
  legalEntityName?: string | null;
  companyLinkedInUrl?: string | null;
  linkedInIntel?: LinkedInIntelSummary | null;
  multiTouchAudit?: MultiTouchAuditRecord;
  rawIntelligence: Record<string, any>;
  
  // Business Intelligence & Scale
  scaleSummary?: string;
  officeSqFt?: number | null;
  notableProjects?: string[];
  businessOverview?: string;
  segment?: string;

  isQualified: boolean;
  rejectionReason?: string;
}

export interface ScoutMissionInput {
  jobId: string;
  area: string;
  category?: string;
  query?: string;
  targetLimit?: number;
  assignedToId?: string | null;
  signal?: AbortSignal;
}
