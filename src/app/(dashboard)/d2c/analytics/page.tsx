import { requireAnyPagePermission } from '@/lib/rbac/server-access';
import { getFullD2cAnalytics } from '@/lib/d2c/analytics-service';
import AnalyticsClient from '@/components/d2c-admin/AnalyticsClient';

export const dynamic = 'force-dynamic';

export default async function D2cSiteAnalyticsPage() {
  await requireAnyPagePermission(['d2c.view', 'd2c.analytics']);
  const initialAnalytics = await getFullD2cAnalytics('30d');
  return <AnalyticsClient initialData={initialAnalytics} />;
}
