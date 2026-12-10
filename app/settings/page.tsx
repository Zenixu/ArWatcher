import { redirect } from 'next/navigation';
import { SettingsClient } from '@/components/settings/SettingsClient';
import { getSessionUser } from '@/lib/auth/session';

/**
 * Server-guarded entry point for the account settings screen.
 *
 * @returns Settings client, or redirects unauthenticated visitors to login.
 */
export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  return <SettingsClient />;
}
