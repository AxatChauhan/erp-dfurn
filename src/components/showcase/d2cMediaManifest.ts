// Single swappable media manifest for the D'furn D2C storefront (/showcase).
// Replace any image in public/showcase/d2c/ or update paths here once final shoots arrive.

export const D2C_MEDIA = {
  intro: {
    doorExterior: '/showcase/d2c/intro/01-door-exterior.jpg',
    roomEmpty: '/showcase/d2c/intro/02-room-empty.jpg',
    roomFestive: '/showcase/d2c/intro/03-room-festive.jpg',
    slidingDoorGlass: '/showcase/d2c/intro/04-sliding-door-glass.jpg',
    outdoorEmpty: '/showcase/d2c/intro/05-outdoor-empty.jpg',
    outdoorFurnished: '/showcase/d2c/intro/06-outdoor-furnished.jpg',
    logoCloseup: '/showcase/d2c/intro/07-logo-closeup.jpg',
    pieces: {
      rug: '/showcase/d2c/intro/pieces/rug.webp',
      sofa: '/showcase/d2c/intro/pieces/sofa.webp',
      sideTable: '/showcase/d2c/intro/pieces/side-table.webp',
      coffeeTable: '/showcase/d2c/intro/pieces/coffee-table.webp',
      vase: '/showcase/d2c/intro/pieces/vase.webp',
    },
  },
  hero: {
    living: {
      empty: '/showcase/d2c/hero/living-empty.jpg',
      furnished: '/showcase/d2c/hero/living-furnished.jpg',
    },
    bedroom: {
      empty: '/showcase/d2c/hero/bedroom-empty.jpg',
      furnished: '/showcase/d2c/hero/bedroom-furnished-v3.jpg',
    },
    outdoor: {
      empty: '/showcase/d2c/hero/outdoor-empty.jpg',
      furnished: '/showcase/d2c/hero/outdoor-furnished.jpg',
    },
    wfh: {
      empty: '/showcase/d2c/hero/wfh-empty.jpg',
      furnished: '/showcase/d2c/hero/wfh-furnished.jpg',
    },
    foyers: {
      empty: '/showcase/d2c/hero/foyers-empty.jpg',
      furnished: '/showcase/d2c/hero/foyers-furnished.jpg',
    },
  },
  categories: {
    living: '/showcase/d2c/categories/cat-living.jpg',
    bedroom: '/showcase/d2c/categories/cat-bedroom.jpg',
    outdoor: '/showcase/d2c/categories/cat-outdoor.webp',
    wfh: '/showcase/d2c/categories/cat-wfh.jpg',
    foyers: '/showcase/d2c/categories/cat-foyers.webp',
  },
  rigidity: {
    waterBeading: '/showcase/d2c/rigidity/water-beading.jpg',
    aluminumWeld: '/showcase/d2c/rigidity/aluminum-weld.jpg',
    livelinessSun: '/showcase/d2c/rigidity/liveliness-sun.webp',
  },
  custom: {
    swatchesFlatlay: '/showcase/d2c/custom/swatches-flatlay.jpg',
    weaveDetail: '/showcase/d2c/custom/weave-detail.jpg',
  },
  journey: [
    '/showcase/d2c/journey/journey-00-order.jpg',
    '/showcase/d2c/pages/about-workshop.jpg',
    '/showcase/d2c/journey/step-50-craft.jpg',
    '/showcase/d2c/journey/journey-60-dispatch.jpg',
    '/showcase/d2c/journey/step-00-order.jpg',
    '/showcase/d2c/journey/journey-100-installed.jpg',
  ],
  lifestyle: {
    living: '/showcase/d2c/lifestyle/living-in-use.jpg',
    bedroom: '/showcase/d2c/lifestyle/bedroom-in-use.jpg',
    outdoor: '/showcase/d2c/lifestyle/outdoor-in-use.webp',
    wfh: '/showcase/d2c/lifestyle/wfh-in-use.jpg',
    foyers: '/showcase/d2c/lifestyle/foyers-in-use.webp',
    terrace: '/showcase/d2c/lifestyle/terrace-in-use.jpg',
    pool: '/showcase/d2c/lifestyle/pool-in-use.webp',
    balconyLounge: '/showcase/d2c/lifestyle/balcony-lounge-in-use.webp',
  },
  pages: {
    aboutWorkshop: '/showcase/d2c/pages/about-workshop.jpg',
    loginEditorial: '/showcase/d2c/pages/login-editorial.jpg',
  },
  trust: {
    bwBenchStitching: '/showcase/d2c/trust/bw-bench-stitching.jpg',
    bwTigJoinery: '/showcase/d2c/trust/bw-tig-joinery.jpg',
    workshopSerialPlate: '/showcase/d2c/trust/workshop-serial-plate.jpg',
    spaceVillaTerrace: '/showcase/d2c/lifestyle/terrace-in-use.jpg',
    spaceAhmedabadResidence: '/showcase/d2c/lifestyle/living-in-use.jpg',
    spaceWorkplaceStudy: '/showcase/d2c/lifestyle/wfh-in-use.jpg',
  },
  previewProducts: {
    bedBoucle: '/showcase/d2c/preview-products/bed-boucle.png',
    bedsideTeak: '/showcase/d2c/preview-products/bedside-teak.png',
    bedroomBench: '/showcase/d2c/preview-products/bedroom-bench.png',
    readingChair: '/showcase/d2c/preview-products/reading-chair.png',
    wfhDesk: '/showcase/d2c/preview-products/wfh-desk.png',
    wfhChair: '/showcase/d2c/preview-products/wfh-chair.png',
    wfhCredenza: '/showcase/d2c/preview-products/wfh-credenza.png',
    wfhTaskTable: '/showcase/d2c/preview-products/wfh-task-table.png',
    foyerConsole: '/showcase/d2c/preview-products/foyer-console.png',
    foyerBench: '/showcase/d2c/preview-products/foyer-bench.png',
    foyerCabinet: '/showcase/d2c/preview-products/foyer-cabinet.png',
    foyerPouf: '/showcase/d2c/preview-products/foyer-pouf.png',
    livingLoungeChair1: '/showcase/d2c/preview-products/living-lounge-chair-1.png',
    livingLoungeChair2: '/showcase/d2c/preview-products/living-lounge-chair-2.png',
    livingSideTable1: '/showcase/d2c/preview-products/living-side-table-1.png',
    livingSideTable2: '/showcase/d2c/preview-products/living-side-table-2.png',
  },
} as const;

export function getLifestyleFallbackForCategory(categorySlug: string): string {
  switch (categorySlug) {
    case 'living':
      return D2C_MEDIA.lifestyle.living;
    case 'bedroom':
      return D2C_MEDIA.lifestyle.bedroom;
    case 'work-from-home':
      return D2C_MEDIA.lifestyle.wfh;
    case 'foyers':
      return D2C_MEDIA.lifestyle.foyers;
    case 'outdoor':
    default:
      return D2C_MEDIA.lifestyle.outdoor;
  }
}
