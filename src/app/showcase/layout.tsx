import type { ReactNode } from 'react';
import { ShowcaseProvider } from '@/components/showcase/ShowcaseContext';
import '@/components/showcase/showcaseEffects.css';

const INTRO_PREPAINT_SCRIPT = `try{if(sessionStorage.getItem('dfurn_showcase_intro_seen')==='1'||window.matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.dataset.dfurnIntro='skip';}}catch(e){}`;

export default function ShowcaseLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INTRO_PREPAINT_SCRIPT }} />
      <ShowcaseProvider>{children}</ShowcaseProvider>
    </>
  );
}
