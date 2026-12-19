import type { Metadata } from 'next';
import { LoginClient } from '@/components/showcase/LoginClient';

export const metadata: Metadata = {
  title: "Sign in · D'furn",
  description: "Sign in or create your D'furn account to manage saved finishes and room selections.",
};

export default function ShowcaseLoginPage() {
  return <LoginClient />;
}
