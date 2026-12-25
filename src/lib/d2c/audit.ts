import { prisma } from '@/lib/prisma';

export type D2cAuditArea =
  | 'Orders'
  | 'Products'
  | 'Catalogues'
  | 'Inventory'
  | 'Coupons'
  | 'Sets'
  | 'Logistics'
  | 'Support'
  | 'DataRequests'
  | 'CMS'
  | 'Settings';

export interface D2cAuditInput {
  actorUserId?: string | null;
  actorName: string;
  area: D2cAuditArea;
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
}

export function formatAuditPayload(input: D2cAuditInput) {
  return {
    actorUserId: input.actorUserId ?? null,
    actorName: input.actorName.replaceAll('\u2014', '·').trim() || 'Staff',
    area: input.area,
    action: input.action.replaceAll('\u2014', '·').trim(),
    entity: input.entity.trim(),
    entityId: input.entityId.trim(),
    beforeJson: input.before === undefined ? undefined : (input.before as object),
    afterJson: input.after === undefined ? undefined : (input.after as object),
  };
}

export async function logD2cAudit(input: D2cAuditInput): Promise<void> {
  try {
    const data = formatAuditPayload(input);
    await prisma.d2cAuditLog.create({ data });
  } catch (err) {
    console.error('[d2c-audit] failed to log audit entry:', err);
  }
}
