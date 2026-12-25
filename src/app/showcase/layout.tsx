import { Suspense, type ReactNode } from 'react';
import { Plus_Jakarta_Sans, Outfit, JetBrains_Mono } from 'next/font/google';
import { ShowcaseProvider } from '@/components/showcase/ShowcaseContext';
import {
  getCachedCatalog,
  getCachedCms,
  getCachedSets,
} from '@/lib/d2c/storefront-service';
import {
  hydrateShowcaseSets,
  serializeCmsBootstrap,
} from '@/lib/d2c/showcase-hydrator';
import '@/components/showcase/d2cEffects.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-outfit',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const INTRO_PREPAINT_SCRIPT = `try{if(sessionStorage.getItem('dfurn_d2c_intro_seen')==='1'||window.matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.dataset.d2cIntro='skip';}}catch(e){}`;

async function ShowcaseBootstrap({ children }: { children: ReactNode }) {
  try {
    const [catalog, cmsRaw, setsRaw] = await Promise.all([
      getCachedCatalog(),
      getCachedCms(),
      getCachedSets(),
    ]);
    const cms = serializeCmsBootstrap(cmsRaw);
    const sets = hydrateShowcaseSets(
      setsRaw.map((s) => ({
        ...s,
        galleryUrls: Array.isArray(s.galleryUrls) ? s.galleryUrls : [],
        highlights: Array.isArray(s.highlights) ? s.highlights : [],
      })),
      catalog.products,
      catalog.spaces
    );
    return (
      <ShowcaseProvider initialCatalog={catalog} initialCms={cms} initialSets={sets}>
        {children}
      </ShowcaseProvider>
    );
  } catch {
    return <ShowcaseProvider>{children}</ShowcaseProvider>;
  }
}

export default function ShowcaseLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${plusJakartaSans.variable} ${outfit.variable} ${jetbrainsMono.variable} df-d2c-root`}
    >
      <script dangerouslySetInnerHTML={{ __html: INTRO_PREPAINT_SCRIPT }} />
      <Suspense fallback={<div className="min-h-screen bg-white" />}>
        <ShowcaseBootstrap>{children}</ShowcaseBootstrap>
      </Suspense>
    </div>
  );
}
