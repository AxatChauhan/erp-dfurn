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
    moduleKey: 'jobOrders',
    label: 'Operations -> Job Orders',
    description: 'Production work orders, BOM tracking, and delivery readiness',
    features: [
      {
        key: 'jobOrders.view',
        label: 'View Job Orders',
        description: 'Open ERP Job Orders board and inspect production progress',
      },
      {
        key: 'jobOrders.edit',
        label: 'Manage Job Orders & Production',
        description: 'Create job orders, update BOM/procurement/production stages, and complete builds',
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
      {
        key: 'products.processes',
        label: 'Manufacturing Processes',
        description: 'Manage premade manufacturing processes, cycle times, and operation costs',
      },
    ],
  },
  {
    moduleKey: 'inventory',
    label: 'Main Inventory & Raw Materials',
    description: 'Raw material stock ledger, reorder levels, and D2C order BOM procurement alerts',
    features: [
      {
        key: 'inventory.view',
        label: 'View Raw Materials & Alerts',
        description: 'Inspect main raw material balances, reorder levels, and order material checks',
      },
      {
        key: 'inventory.edit',
        label: 'Adjust Raw Material Stock',
        description: 'Create raw materials and post inward, consumption, or adjustment ledger entries',
      },
      {
        key: 'inventory.procure',
        label: 'Manage Procurement Alerts',
        description: 'Approve reorder thresholds and resolve low-stock order alerts',
      },
    ],
  },
  {
    moduleKey: 'd2c',
    label: 'D2C Storefront & E-Commerce',
    description: 'Control /showcase catalog, pricing approvals, orders, inventory, promotions, logistics, support, and CMS',
    features: [
      {
        key: 'd2c.view',
        label: 'View D2C Overview',
        description: 'Open D2C executive KPIs and read-only storefront screens',
      },
      {
        key: 'd2c.analytics',
        label: 'View Site Analytics & Retention',
        description: 'Inspect visitor funnels, retention cohorts, traffic UTM, and export analytics CSVs',
      },
      {
        key: 'd2c.catalog',
        label: 'Manage Catalog, Products & Books',
        description: 'Edit spaces, categories, products, sizes, master fabric books, and shades',
      },
      {
        key: 'd2c.pricingApprove',
        label: 'Verify Pricing & Approve Media',
        description: 'Maker-checker verification of variant prices and dual-person lifestyle photo approval',
      },
      {
        key: 'd2c.orders',
        label: 'Manage D2C Orders & Invoices',
        description: 'Advance order statuses, flag resolution, GST invoices, and ERP Job Order sync',
      },
      {
        key: 'd2c.refunds',
        label: 'Issue Refunds',
        description: 'Process Razorpay refunds and credit notes (SUPER_ADMIN unlimited; others capped at ₹5,000)',
      },
      {
        key: 'd2c.inventory',
        label: 'Manage FG Inventory Ledger',
        description: 'Post finished-goods stock inward and adjustment entries',
      },
      {
        key: 'd2c.coupons',
        label: 'Manage Coupons',
        description: 'Create, toggle, and track D2C promo codes and discount rules',
      },
      {
        key: 'd2c.sets',
        label: 'Manage Curated Room Sets',
        description: 'Create, edit, and activate multi-piece curated furniture sets',
      },
      {
        key: 'd2c.promotions',
        label: 'Manage Coupons & Room Sets (Combined)',
        description: 'Combined access to both D2C coupons and curated room sets',
      },
      {
        key: 'd2c.logistics',
        label: 'Manage Delivery & Install Logistics',
        description: 'Assign install crews, partners, and vehicles to orders',
      },
      {
        key: 'd2c.support',
        label: 'Manage Support & DPDP Requests',
        description: 'Handle customer support tickets, dealer enquiries, and DPDP data copy/deletion requests',
      },
      {
        key: 'd2c.cms',
        label: 'Manage Storefront CMS & Settings',
        description: 'Edit homepage sections, policies, brand GST info, delivery pincodes, and slot limits',
      },
      {
        key: 'd2c.audit',
        label: 'View D2C Audit Log',
        description: 'Inspect immutable before/after audit history across all D2C admin actions',
      },
    ],
  },
  {
    moduleKey: 'mobileApp',
    label: 'Mobile ERP App (com.dfurn.app)',
    description: 'Sign in to com.dfurn.app and open /app mobile ERP modules (and desktop APK launcher)',
    features: [
      {
        key: 'mobileApp.view',
        label: 'Mobile ERP App Access',
        description: 'Sign in to com.dfurn.app, use /app mobile ERP, and see APK launcher in sidebar',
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
    'mobileApp.view',
  ]),
  SALES: withTrue(['leads.view', 'mobileApp.view']),
  USER: withTrue(['leads.view', 'mobileApp.view']),
  INVENTORY: withTrue([
    'products.catalogue',
    'products.hierarchy',
    'products.edit',
    'products.processes',
    'inventory.view',
    'inventory.edit',
    'inventory.procure',
    'mobileApp.view',
  ]),
  FINANCE: withTrue([
    'dashboard.view',
    'quotations.view',
    'clients.view',
    'mobileApp.view',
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
  if (permMap['products.processes']) return '/products/processes';
  if (permMap['products.hierarchy']) return '/products/hierarchy';
  if (permMap['inventory.view']) return '/inventory';
  if (permMap['hrm.employees']) return '/hrm/employees';
  if (permMap['hrm.attendance']) return '/hrm/attendance';
  if (permMap['hrm.register']) return '/hrm/attendance-register';
  if (permMap['d2c.view']) return '/d2c';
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
  if (pathname === '/job-orders' || pathname.startsWith('/job-orders/')) return ['jobOrders.view'];
  if (pathname === '/clients' || pathname.startsWith('/clients/')) return ['clients.view'];
  if (pathname === '/hrm/employees' || pathname.startsWith('/hrm/employees/')) return ['hrm.employees'];
  if (pathname === '/hrm/attendance') return ['hrm.attendance'];
  if (pathname === '/hrm/attendance-register') return ['hrm.register'];
  if (pathname === '/hrm' || pathname.startsWith('/hrm/')) return ['hrm.employees', 'hrm.attendance', 'hrm.register'];
  if (pathname === '/products/processes' || pathname.startsWith('/products/processes/')) return ['products.processes'];
  if (pathname === '/products/hierarchy' || pathname.startsWith('/products/hierarchy/')) return ['products.hierarchy'];
  if (pathname === '/products' || pathname.startsWith('/products/')) return ['products.catalogue'];
  if (pathname === '/inventory' || pathname.startsWith('/inventory/')) return ['inventory.view'];
  if (pathname === '/d2c/analytics' || pathname.startsWith('/d2c/analytics/')) return ['d2c.view', 'd2c.analytics'];
  if (pathname === '/d2c/products' || pathname.startsWith('/d2c/products/') || pathname.startsWith('/d2c/categories/') || pathname.startsWith('/d2c/catalogues')) {
    return ['d2c.view', 'd2c.catalog'];
  }
  if (pathname.startsWith('/d2c/inventory')) return ['d2c.view', 'd2c.inventory'];
  if (pathname.startsWith('/d2c/orders')) return ['d2c.view', 'd2c.orders'];
  if (pathname.startsWith('/d2c/coupons')) return ['d2c.view', 'd2c.coupons', 'd2c.promotions'];
  if (pathname.startsWith('/d2c/sets')) return ['d2c.view', 'd2c.sets', 'd2c.promotions'];
  if (pathname.startsWith('/d2c/promotions')) return ['d2c.view', 'd2c.coupons', 'd2c.sets', 'd2c.promotions'];
  if (pathname.startsWith('/d2c/logistics')) return ['d2c.view', 'd2c.logistics'];
  if (pathname.startsWith('/d2c/support')) return ['d2c.view', 'd2c.support'];
  if (pathname.startsWith('/d2c/cms')) return ['d2c.view', 'd2c.cms'];
  if (pathname === '/d2c' || pathname.startsWith('/d2c/')) return ['d2c.view'];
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
  if (pathname.startsWith('/api/job-orders')) {
    return m === 'GET' ? ['jobOrders.view', 'd2c.orders'] : ['jobOrders.edit', 'd2c.orders'];
  }
  if (pathname.startsWith('/api/products/processes')) {
    return m === 'GET' ? ['products.catalogue', 'products.processes'] : ['products.processes', 'products.edit'];
  }
  if (pathname.startsWith('/api/products')) return m === 'GET' ? ['products.catalogue', 'products.hierarchy'] : ['products.edit'];
  if (pathname.startsWith('/api/inventory')) return m === 'GET' ? ['inventory.view'] : ['inventory.edit'];
  if (pathname.startsWith('/api/d2c-admin/analytics')) return ['d2c.view', 'd2c.analytics'];
  if (pathname.startsWith('/api/d2c-admin/reviews')) return m === 'GET' ? ['d2c.view', 'd2c.support'] : ['d2c.support', 'd2c.catalog'];
  if (pathname.startsWith('/api/d2c-admin/orders') && pathname.includes('/refund')) return ['d2c.refunds'];
  if (pathname.startsWith('/api/d2c-admin/orders') || pathname.startsWith('/api/d2c-admin/job-orders')) {
    return m === 'GET' ? ['d2c.view', 'd2c.orders'] : ['d2c.orders'];
  }
  if (pathname.includes('/variants/verify') || pathname.includes('/media/approve')) return ['d2c.pricingApprove'];
  if (pathname.startsWith('/api/d2c-admin/products') || pathname.startsWith('/api/d2c-admin/categories') || pathname.startsWith('/api/d2c-admin/catalogues')) {
    return m === 'GET' ? ['d2c.view', 'd2c.catalog'] : ['d2c.catalog'];
  }
  if (pathname.startsWith('/api/d2c-admin/inventory')) return m === 'GET' ? ['d2c.view', 'd2c.inventory'] : ['d2c.inventory'];
  if (pathname.startsWith('/api/d2c-admin/coupons')) return m === 'GET' ? ['d2c.view', 'd2c.coupons', 'd2c.promotions'] : ['d2c.coupons', 'd2c.promotions'];
  if (pathname.startsWith('/api/d2c-admin/sets')) return m === 'GET' ? ['d2c.view', 'd2c.sets', 'd2c.promotions'] : ['d2c.sets', 'd2c.promotions'];
  if (pathname.startsWith('/api/d2c-admin/promotions')) return m === 'GET' ? ['d2c.view', 'd2c.coupons', 'd2c.sets', 'd2c.promotions'] : ['d2c.promotions'];
  if (pathname.startsWith('/api/d2c-admin/logistics')) return m === 'GET' ? ['d2c.view', 'd2c.logistics'] : ['d2c.logistics'];
  if (pathname.startsWith('/api/d2c-admin/support')) return m === 'GET' ? ['d2c.view', 'd2c.support'] : ['d2c.support'];
  if (pathname.startsWith('/api/d2c-admin/cms') || pathname.startsWith('/api/d2c-admin/settings')) {
    return m === 'GET' ? ['d2c.view', 'd2c.cms'] : ['d2c.cms'];
  }
  if (pathname.startsWith('/api/d2c-admin/audit')) return ['d2c.audit'];
  if (pathname.startsWith('/api/d2c-admin')) return ['d2c.view'];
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
