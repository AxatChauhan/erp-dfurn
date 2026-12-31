import { prisma } from '../src/lib/prisma';

const TARGET_ROLES = ['SALES', 'LEAD_ANALYST', 'INVENTORY', 'FINANCE'] as const;

async function main() {
  for (const role of TARGET_ROLES) {
    const existing = await prisma.rolePermission.findUnique({
      where: { role },
    });

    if (!existing) {
      console.log(`[skip] ${role}: no saved RolePermission row (code default applies)`);
      continue;
    }

    const current =
      existing.permissions && typeof existing.permissions === 'object' && !Array.isArray(existing.permissions)
        ? (existing.permissions as Record<string, boolean>)
        : {};

    if (current['mobileApp.view'] === true) {
      console.log(`[ok] ${role}: mobileApp.view already true`);
      continue;
    }

    await prisma.rolePermission.update({
      where: { role },
      data: {
        permissions: {
          ...current,
          'mobileApp.view': true,
        },
      },
    });
    console.log(`[updated] ${role}: set mobileApp.view = true`);
  }
}

main()
  .catch((err) => {
    console.error('Failed to backfill mobileApp.view RBAC baselines:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
