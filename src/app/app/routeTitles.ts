const ROUTE_TITLE_ENTRIES: Array<[string, string]> = [
  ['/app/delivery', 'Delivery & Install'],
  ['/app/enquiries', 'Enquiries'],
  ['/app/quotations', 'Quotations'],
  ['/app/' + 'clients', 'Clients'],
  ['/app/leads', 'Leads CRM'],
  ['/app/orders', 'D2C Orders'],
  ['/app/jobs', 'Job Orders'],
  ['/app/inventory', 'Inventory'],
  ['/app/products', 'Products'],
  ['/app/hrm', 'Team & Attendance'],
  ['/app/d2c', 'D2C Storefront'],
  ['/app/users', 'Users & Access'],
  ['/app/more', 'All ERP Modules'],
];

export function resolveMobileAppTitle(pathname: string): string {
  if (pathname === '/app') return 'Command Center';
  for (const [prefix, label] of ROUTE_TITLE_ENTRIES) {
    if (pathname.startsWith(prefix)) return label;
  }
  return 'ERP Portal';
}
