import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '@/lib/prisma';
import { requireAnyPagePermission, hasPermission } from '@/lib/rbac/server-access';
import CmsSettingsClient from '@/components/d2c-admin/CmsSettingsClient';

export default async function D2cCmsAdminPage() {
  const { permissions } = await requireAnyPagePermission(['d2c.view', 'd2c.cms']);
  const canEdit = hasPermission(permissions, 'd2c.cms');
  const canAudit = hasPermission(permissions, 'd2c.audit');

  const [config, sections, policies, tiers, audit] = await Promise.all([
    prisma.d2cSiteConfig.findUnique({ where: { id: 'default' } }),
    prisma.d2cPageSection.findMany({ orderBy: [{ pageKey: 'asc' }, { sortOrder: 'asc' }] }),
    prisma.d2cPolicyPage.findMany({ orderBy: { slug: 'asc' } }),
    prisma.d2cDeliveryTier.findMany({ orderBy: { sortOrder: 'asc' } }),
    canAudit
      ? prisma.d2cAuditLog.findMany({ take: 60, orderBy: { createdAt: 'desc' } })
      : Promise.resolve([]),
  ]);

  const pinRaw = fs.readFileSync(
    path.join(process.cwd(), 'prisma', 'data', 'pincodes-in.json'),
    'utf8'
  );
  const pincodeDirectory = JSON.parse(pinRaw);

  return (
    <CmsSettingsClient
      initialConfig={config}
      initialSections={sections}
      initialPolicies={policies}
      initialTiers={tiers}
      initialAudit={audit}
      pincodeDirectory={pincodeDirectory}
      canEdit={canEdit}
      canAudit={canAudit}
    />
  );
}
