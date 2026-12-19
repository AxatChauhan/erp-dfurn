import type { Metadata } from 'next';
import { AboutClient } from '@/components/showcase/AboutClient';

export const metadata: Metadata = {
  title: "About · D'furn",
  description:
    'Discover the workshop, marine-grade materials, and modular craft behind D-furn indoor and outdoor furniture.',
};

export default function ShowcaseAboutPage() {
  return <AboutClient />;
}
