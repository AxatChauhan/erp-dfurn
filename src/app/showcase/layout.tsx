import type { ReactNode } from 'react';
import { ShowcaseProvider } from '@/components/showcase/ShowcaseContext';
import '@/components/showcase/showcaseEffects.css';

export default function ShowcaseLayout({ children }: { children: ReactNode }) {
  return <ShowcaseProvider>{children}</ShowcaseProvider>;
}
