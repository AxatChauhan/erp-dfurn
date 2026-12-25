import type { Metadata } from 'next';
import { AccountDashboardClient } from '@/components/showcase/AccountDashboardClient';

export const metadata: Metadata = {
  title: "My Account · D'furn",
  description: "View orders, download GST tax invoices, manage delivery addresses, and privacy requests.",
};

export default function ShowcaseAccountPage() {
  return <AccountDashboardClient />;
}
