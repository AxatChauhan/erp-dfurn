import type { Metadata } from 'next';
import { ShowcaseClient } from '@/components/showcase/ShowcaseClient';

export const metadata: Metadata = {
  title: "D'furn · Architectural Living, Bedroom, Outdoor & Workspace Furniture",
  description:
    'Modular living sofas, serene bedrooms, all-weather outdoor lounges, home workspaces, and architectural foyer furniture crafted in India.',
};

export default function ShowcasePage() {
  return <ShowcaseClient />;
}
