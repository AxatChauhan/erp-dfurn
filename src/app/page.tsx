import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getAuthenticatedSession } from '@/lib/auth';
import { resolveUserPermissionsFromDb } from '@/lib/rbac/server-access';
import { getFirstAllowedRoute } from '@/lib/rbac/permissions';

export const instant = false;

export default async function Home() {
  await connection();
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect('/login');
  }
  const access = await resolveUserPermissionsFromDb(session.userId, session.role);
  redirect(getFirstAllowedRoute(access.permissions));
}
