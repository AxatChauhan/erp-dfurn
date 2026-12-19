import type { ReactNode } from 'react';
import { Geist } from 'next/font/google';
import { ShowcaseProvider } from '@/components/showcase/ShowcaseContext';
import '@/components/showcase/d2cEffects.css';

const geist = Geist({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-geist',
  display: 'swap',
});

const INTRO_PREPAINT_SCRIPT = `try{if(sessionStorage.getItem('dfurn_d2c_intro_seen')==='1'||window.matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.dataset.d2cIntro='skip';}}catch(e){}`;

export default function ShowcaseLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${geist.variable} df-d2c-root`}>
      <script dangerouslySetInnerHTML={{ __html: INTRO_PREPAINT_SCRIPT }} />
      <ShowcaseProvider>{children}</ShowcaseProvider>
    </div>
  );
}
