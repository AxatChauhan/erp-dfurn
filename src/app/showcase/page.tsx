import type { Metadata } from 'next';
import { ShowcaseClient } from '@/components/showcase/ShowcaseClient';

export const metadata: Metadata = {
  title: "D'furn — Architectural Living & Outdoor Showcase",
  description:
    'Modular living sofas, all-weather outdoor lounges, and sculpted solid-wood tables crafted for residential, patio, and hospitality spaces.',
};

export default function ShowcasePage() {
  return <ShowcaseClient />;
}
