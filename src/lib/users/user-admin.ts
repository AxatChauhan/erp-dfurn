import { Prisma } from '@prisma/client';

export const ALLOWED_USER_ROLES = [
  'SUPER_ADMIN',
  'LEAD_ANALYST',
  'SALES',
  'MANAGER',
  'INVENTORY',
  'FINANCE',
] as const;

export type AllowedUserRole = (typeof ALLOWED_USER_ROLES)[number];

export const DEFAULT_DESIGNATION_BY_ROLE: Record<string, string> = {
  LEAD_ANALYST: 'Lead Analyst',
  SALES: 'Commercial Sales Executive',
  MANAGER: 'Operations Manager',
  INVENTORY: 'Inventory Administrator',
  FINANCE: 'Finance Executive',
  SUPER_ADMIN: 'System Administrator',
};

export function normalizeUsername(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

export function validateUserCredentialsInput(input: {
  username?: unknown;
  password?: unknown;
  requirePassword: boolean;
}): string | null {
  const username = normalizeUsername(input.username);
  if (!username || username.length < 3) {
    return 'Username must be at least 3 characters.';
  }
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return 'Username may only contain letters, numbers, dots, underscores, and hyphens.';
  }
  const password = String(input.password ?? '');
  if (input.requirePassword && password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  if (!input.requirePassword && password.length > 0 && password.length < 6) {
    return 'New password must be at least 6 characters.';
  }
  return null;
}

export function normalizeRoleInput(raw: unknown): string {
  const upper = String(raw ?? 'SALES').trim().toUpperCase();
  if ((ALLOWED_USER_ROLES as readonly string[]).includes(upper) || upper.startsWith('LEAD_ANALYST')) {
    return upper;
  }
  return 'SALES';
}

export async function generateNextStaffCode(
  tx: Prisma.TransactionClient,
  prefix: 'EMP' | 'SLS' = 'SLS'
): Promise<string> {
  const existing = await tx.employee.findMany({
    where: { employeeCode: { startsWith: `${prefix}-` } },
    select: { employeeCode: true },
  });
  let maxSeq = 1000;
  for (const row of existing) {
    const m = row.employeeCode.match(/(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  let nextSeq = maxSeq + 1;
  while (true) {
    const code = `${prefix}-${nextSeq}`;
    const conflict = await tx.employee.findUnique({
      where: { employeeCode: code },
      select: { id: true },
    });
    if (!conflict) return code;
    nextSeq++;
  }
}

export async function createLinkedEmployeeTx(
  tx: Prisma.TransactionClient,
  params: {
    name: string;
    role: string;
    designation?: string | null;
    phone?: string | null;
    assignedCategories?: unknown;
  }
): Promise<string> {
  const dept =
    (await tx.department.findFirst({ where: { code: 'DEP-OFFC' } })) ||
    (await tx.department.findFirst());
  if (!dept) {
    throw new Error('No Department found in HRM to create an employee profile.');
  }

  const employeeCode = await generateNextStaffCode(tx, 'SLS');
  const designation =
    String(params.designation ?? '').trim() ||
    DEFAULT_DESIGNATION_BY_ROLE[params.role] ||
    'Commercial Sales Executive';

  const emp = await tx.employee.create({
    data: {
      employeeCode,
      name: params.name,
      departmentId: dept.id,
      designation,
      phone: String(params.phone ?? '').trim() || 'Not provided',
      isActive: true,
      telephonyEnabled: params.role === 'SALES' || params.role.startsWith('LEAD_ANALYST'),
      assignedCategories: Array.isArray(params.assignedCategories)
        ? params.assignedCategories.map(String)
        : [],
    },
  });
  return emp.id;
}

export function sanitizeUserRecord(u: {
  id: string;
  name: string;
  username: string;
  role: string;
  employeeId: string | null;
  customPermissions?: unknown;
  createdAt?: Date;
  employee?: {
    id: string;
    name: string;
    employeeCode: string;
    designation: string;
    phone?: string | null;
    isActive: boolean;
  } | null;
}) {
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    role: u.role,
    employeeId: u.employeeId,
    customPermissions:
      u.customPermissions && typeof u.customPermissions === 'object'
        ? u.customPermissions
        : null,
    employee: u.employee
      ? {
          id: u.employee.id,
          name: u.employee.name,
          employeeCode: u.employee.employeeCode,
          designation: u.employee.designation,
          phone: u.employee.phone || null,
          isActive: u.employee.isActive,
        }
      : null,
    createdAt: u.createdAt ? u.createdAt.toISOString() : undefined,
  };
}
