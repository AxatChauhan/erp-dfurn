import type { ReactNode } from 'react';
import { ShowcaseProvider } from '@/components/showcase/ShowcaseContext';

export default function ShowcaseLayout({ children }: { children: ReactNode }) {
  return <ShowcaseProvider>{children}</ShowcaseProvider>;
}
