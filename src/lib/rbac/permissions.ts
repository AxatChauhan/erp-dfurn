/**
 * Canonical RBAC Permission Registry & Pure Resolution Helpers
 * Edge, Browser, and Node compatible (no DB imports).
 * Strictly zero em dashes.
 */

export interface PermissionSubFeature {
  key: string;
  label: string;
  description: string;
}

export interface PermissionModuleDefinition {
  moduleKey: string;
  label: string;
  description: string;
  features: PermissionSubFeature[];
}

export const PERMISSION_MODULES: PermissionModuleDefinition[] = [
  {
    moduleKey: 'dashboard',
    label: 'Dashboard',
    description: 'Executive metrics, funnel summary, and quick stats',
    features: [
      {
        key: 'dashboard.view',
        label: 'View Dashboard',
        description: 'Open Dashboard overview page and KPIs',
      },
    ],
  },
  {
    moduleKey: 'leads',
    label: 'Sales -> Leads',
    description: 'Lead Engine workspace, calling, and conversion pipeline',
    features: [
      {
        key: 'leads.view',
        label: 'View Leads',
        description: 'View Leads workspace, search/filter leads, and inspect lead details',
      },
      {
        key: 'leads.edit',
        label: 'Work Leads (Stages & Notes)',
        description: 'Log calls/texts, update lead stage, and save account notes',
      },
      {
        key: 'leads.todayActivity',
        label: "Today's Activity",
        description: 'View own calls, WhatsApp/SMS texts, and site visits done today',
      },
      {
        key: 'leads.teamActivity',
        label: 'Calling Activity (Team)',
        description: 'Inspect full team Calling Activity & recordings analytics',
      },
      {
        key: 'leads.addManual',
        label: 'Add Lead Manually',
        description: 'Create B2B commercial leads manually',
      },
      {
        key: 'leads.discover',
        label: 'Discover Leads (AI Scrape)',
        description: 'Launch automated Google Maps / web discovery jobs',
      },
      {
        key: 'leads.aiQualifier',
        label: 'AI Qualifier',
        description: 'View and filter AI qualification audits',
      },
      {
        key: 'leads.managePriority',
        label: 'Assign & Manager Notes',
        description: 'Assign leads to reps, star priority, and write manager notes',
      },
      {
        key: 'leads.convert',
        label: 'Convert to Enquiry',
        description: 'Convert qualified/interested leads to ERP Enquiries',
      },
      {
        key: 'leads.delete',
        label: 'Delete Leads',
        description: 'Permanently delete unconverted leads',
      },
    ],
  },
  {
    moduleKey: 'enquiries',
    label: 'Sales -> Enquiries',
    description: 'Customer enquiries, scope items, and stage tracking',
    features: [
      {
        key: 'enquiries.view',
        label: 'View Enquiries',
        description: 'Access Enquiries list and details',
      },
      {
        key: 'enquiries.edit',
        label: 'Create & Edit Enquiries',
        description: 'Add new enquiries, upload files, and log updates',
      },
      {
        key: 'enquiries.delete',
        label: 'Delete Enquiries',
        description: 'Delete enquiries without locked communication trails',
      },
    ],
  },
  {
    moduleKey: 'quotations',
    label: 'Sales -> Quotations',
    description: 'BOQ quotations, revisions, and commercial pricing',
    features: [
      {
        key: 'quotations.view',
        label: 'View Quotations',
        description: 'Open Quotations directory and preview quotes',
      },
      {
        key: 'quotations.edit',
        label: 'Create & Edit Drafts',
        description: 'Build quote revisions, line items, and discounts',
      },
      {
        key: 'quotations.approve',
        label: 'Approve & Convert Quotes',
        description: 'Approve submitted quotes, send to client, or convert to order',
      },
    ],
  },
  {
    moduleKey: 'clients',
    label: 'Sales -> Clients',
    description: 'Client directory, GSTIN profiles, and contacts',
    features: [
      {
        key: 'clients.view',
        label: 'View Clients',
        description: 'Access Clients directory and contact profiles',
      },
      {
        key: 'clients.edit',
        label: 'Create & Edit Clients',
        description: 'Add or update client profiles and addresses',
      },
      {
        key: 'clients.import',
        label: 'Bulk CSV Import',
        description: 'Preview and commit bulk client CSV imports',
      },
    ],
  },
  {
    moduleKey: 'hrm',
    label: 'Team & HR',
    description: 'Employees directory, attendance, and muster roll',
    features: [
      {
        key: 'hrm.employees',
        label: 'Employees',
        description: 'View and manage team members and factory staff',
      },
      {
        key: 'hrm.attendance',
        label: 'Daily Attendance',
        description: 'Mark and edit daily staff attendance',
      },
      {
        key: 'hrm.register',
        label: 'Monthly Register',
        description: 'View monthly attendance muster roll',
      },
    ],
  },
  {
    moduleKey: 'products',
    label: 'Products',
    description: 'Master product catalogue, dimensions, and category tree',
    features: [
      {
        key: 'products.catalogue',
        label: 'Catalogue',
        description: 'Browse product catalogue and specifications',
      },
      {
        key: 'products.hierarchy',
        label: 'Categories',
        description: 'Browse product category/series hierarchy',
      },
      {
        key: 'products.edit',
        label: 'Manage Catalogue & Pricing',
        description: 'Create/edit products, variants, and base selling rates',
      },
    ],
  },
  {
    moduleKey: 'mobileApp',
    label: 'Field App Launcher',
    description: 'Sidebar Android Field App (.apk) download and QR launcher',
    features: [
      {
        key: 'mobileApp.view',
        label: 'Field App Launcher',
        description: 'Access Field App (.apk) download link and QR launcher in sidebar',
      },
    ],
  },
  {
    moduleKey: 'users',
    label: 'Users & Access',
    description: 'User credentials, role baselines, and individual overrides',
    features: [
      {
        key: 'users.manage',
        label: 'Manage Users & Permissions',
        description: 'Create/edit user logins and configure module permissions',
      },
    ],
  },
];

export const ALL_PERMISSION_KEYS: string[] = PERMISSION_MODULES.flatMap((m) =>
  m.features.map((f) => f.key)
);

export type PermissionMap = Record<string, boolean>;

export function makeAllPermissions(val: boolean): PermissionMap {
  const map: PermissionMap = {};
  for (const key of ALL_PERMISSION_KEYS) {
    map[key] = val;
  }
  return map;
}

function withTrue(keys: string[]): PermissionMap {
  const map = makeAllPermissions(false);
  for (const key of keys) {
    if (key in map) map[key] = true;
  }
  return map;
}

export const CONFIGURABLE_ROLES = [
  'SALES',
  'LEAD_ANALYST',
  'MANAGER',
  'INVENTORY',
  'FINANCE',
  'SUPER_ADMIN',
] as const;

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  MANAGER: 'Manager',
  LEAD_ANALYST: 'Lead Analyst',
  SALES: 'Sales Rep',
  USER: 'Sales Rep',
  INVENTORY: 'Inventory Admin',
  FINANCE: 'Finance Dept',
};

export const DEFAULT_ROLE_PERMISSIONS: Record<string, PermissionMap> = {
  SUPER_ADMIN: makeAllPermissions(true),
  MANAGER: {
    ...makeAllPermissions(true),
    'users.manage': false,
  },
  LEAD_ANALYST: withTrue([
    'leads.view',
    'leads.teamActivity',
    'leads.discover',
    'leads.aiQualifier',
  ]),
  SALES: withTrue(['leads.view']),
  USER: withTrue(['leads.view']),
  INVENTORY: withTrue([
    'products.catalogue',
    'products.hierarchy',
    'products.edit',
  ]),
  FINANCE: withTrue([
    'dashboard.view',
    'quotations.view',
    'clients.view',
  ]),
};

export function normalizePermissionRole(role?: string | null): string {
  const upper = String(role || 'SALES').trim().toUpperCase();
  if (upper.startsWith('LEAD_ANALYST')) return 'LEAD_ANALYST';
  if (DEFAULT_ROLE_PERMISSIONS[upper]) return upper;
  return 'SALES';
}

export interface CustomUserPermissionsPayload {
  overrides: Record<string, boolean>;
}

export function normalizeCustomPermissions(raw: unknown): CustomUserPermissionsPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const source =
    obj.overrides && typeof obj.overrides === 'object' && !Array.isArray(obj.overrides)
      ? (obj.overrides as Record<string, unknown>)
      : obj;

  const clean: Record<string, boolean> = {};
  for (const key of ALL_PERMISSION_KEYS) {
    if (typeof source[key] === 'boolean') {
      clean[key] = source[key] as boolean;
    }
  }
  return Object.keys(clean).length > 0 ? { overrides: clean } : null;
}

export function normalizeRolePermissionInput(raw: unknown, role: string): PermissionMap {
  const canonicalRole = normalizePermissionRole(role);
  const fallback = DEFAULT_ROLE_PERMISSIONS[canonicalRole] || DEFAULT_ROLE_PERMISSIONS.SALES;
  if (canonicalRole === 'SUPER_ADMIN') {
    return makeAllPermissions(true);
  }
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const result: PermissionMap = {};
  for (const key of ALL_PERMISSION_KEYS) {
    result[key] = typeof src[key] === 'boolean' ? (src[key] as boolean) : Boolean(fallback[key]);
  }
  result['users.manage'] = false; // Only SUPER_ADMIN owns Users & Access governance
  return result;
}

export function buildEffectivePermissionMap(
  role?: string | null,
  roleBaseline?: Record<string, boolean> | null,
  customPermissionsRaw?: unknown
): PermissionMap {
  const canonicalRole = normalizePermissionRole(role);
  if (canonicalRole === 'SUPER_ADMIN') {
    return makeAllPermissions(true);
  }

  const defaults = DEFAULT_ROLE_PERMISSIONS[canonicalRole] || DEFAULT_ROLE_PERMISSIONS.SALES;
  const map: PermissionMap = {};
  for (const key of ALL_PERMISSION_KEYS) {
    if (roleBaseline && typeof roleBaseline[key] === 'boolean') {
      map[key] = roleBaseline[key];
    } else {
      map[key] = Boolean(defaults[key]);
    }
  }

  const parsedCustom = normalizeCustomPermissions(customPermissionsRaw);
  if (parsedCustom) {
    for (const [key, val] of Object.entries(parsedCustom.overrides)) {
      if (key in map) {
        map[key] = val;
      }
    }
  }

  return map;
}

export function hasPermission(permMap: PermissionMap | undefined | null, key: string): boolean {
  if (!permMap) return false;
  return Boolean(permMap[key]);
}

export function hasAnyPermission(permMap: PermissionMap | undefined | null, keys: string[]): boolean {
  if (!permMap) return false;
  return keys.some((k) => Boolean(permMap[k]));
}

export function getFirstAllowedRoute(permMap: PermissionMap | undefined | null): string {
  if (!permMap) return '/lead-engine';
  if (permMap['leads.view']) return '/lead-engine';
  if (permMap['dashboard.view']) return '/dashboard';
  if (permMap['clients.view']) return '/clients';
  if (permMap['enquiries.view']) return '/enquiries';
  if (permMap['quotations.view']) return '/quotations';
  if (permMap['products.catalogue']) return '/products';
  if (permMap['products.hierarchy']) return '/products/hierarchy';
  if (permMap['hrm.employees']) return '/hrm/employees';
  if (permMap['hrm.attendance']) return '/hrm/attendance';
  if (permMap['hrm.register']) return '/hrm/attendance-register';
  if (permMap['users.manage']) return '/users';
  return '/lead-engine';
}

export function getRequiredPermissionsForPagePath(pathname: string): string[] | null {
  if (pathname === '/users' || pathname.startsWith('/users/')) return ['users.manage'];
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) return ['dashboard.view'];
  if (pathname === '/lead-engine' || pathname.startsWith('/lead-engine/') || pathname === '/leads' || pathname.startsWith('/leads/')) {
    return ['leads.view'];
  }
  if (pathname === '/enquiries' || pathname.startsWith('/enquiries/')) return ['enquiries.view'];
  if (pathname === '/quotations' || pathname.startsWith('/quotations/')) return ['quotations.view'];
  if (pathname === '/clients' || pathname.startsWith('/clients/')) return ['clients.view'];
  if (pathname === '/hrm/employees' || pathname.startsWith('/hrm/employees/')) return ['hrm.employees'];
  if (pathname === '/hrm/attendance') return ['hrm.attendance'];
  if (pathname === '/hrm/attendance-register') return ['hrm.register'];
  if (pathname === '/hrm' || pathname.startsWith('/hrm/')) return ['hrm.employees', 'hrm.attendance', 'hrm.register'];
  if (pathname === '/products/hierarchy' || pathname.startsWith('/products/hierarchy/')) return ['products.hierarchy'];
  if (pathname === '/products' || pathname.startsWith('/products/')) return ['products.catalogue'];
  if (pathname === '/app' || pathname.startsWith('/app/')) return ['mobileApp.view'];
  return null;
}

export function getRequiredPermissionsForApiPath(pathname: string, method: string): string[] | null {
  const m = method.toUpperCase();
  if (pathname.startsWith('/api/users')) return ['users.manage'];
  if (pathname.startsWith('/api/hrm')) return ['hrm.employees', 'hrm.attendance', 'hrm.register'];
  if (pathname.startsWith('/api/clients/import')) return ['clients.import'];
  if (pathname.startsWith('/api/clients')) return m === 'GET' ? ['clients.view'] : ['clients.edit'];
  if (pathname.startsWith('/api/enquiries')) return m === 'GET' ? ['enquiries.view'] : m === 'DELETE' ? ['enquiries.delete'] : ['enquiries.edit'];
  if (pathname.startsWith('/api/quotations')) {
    if (pathname.includes('/action')) return ['quotations.approve'];
    return m === 'GET' ? ['quotations.view'] : ['quotations.edit'];
  }
  if (pathname.startsWith('/api/products')) return m === 'GET' ? ['products.catalogue', 'products.hierarchy'] : ['products.edit'];
  if (pathname.startsWith('/api/lead-engine/analyst-metrics')) return ['leads.teamActivity'];
  if (pathname.startsWith('/api/lead-engine/today-activity')) return ['leads.todayActivity', 'leads.teamActivity'];
  if (pathname.startsWith('/api/lead-engine/status') && m === 'POST') return ['leads.edit'];
  if (pathname.startsWith('/api/lead-engine/notes') && m === 'POST') return ['leads.edit'];
  if (pathname.startsWith('/api/lead-engine/toggle-dnc') && m === 'POST') return ['leads.edit'];
  if (pathname.startsWith('/api/lead-engine/jobs') && m === 'POST') return ['leads.discover'];
  if (pathname.startsWith('/api/lead-engine/convert')) return ['leads.convert'];
  if (pathname.startsWith('/api/lead-engine/leads/') && pathname.endsWith('/erase') && m === 'POST') return ['leads.edit'];
  if (pathname.startsWith('/api/lead-engine/leads') && m === 'POST') return ['leads.addManual'];
  if (pathname.startsWith('/api/lead-engine/leads') && m === 'DELETE') return ['leads.delete'];
  if (pathname.startsWith('/api/lead-engine/leads') && m === 'PATCH') return ['leads.managePriority'];
  if (pathname.startsWith('/api/lead-engine')) return ['leads.view'];
  return null;
}
