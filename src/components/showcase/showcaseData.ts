import { filterProductsByQuery } from './searchUtils';

export type ShowcaseProductId = string;

export interface ProductSwatch {
  name: string;
  hex: string;
  image: string;
  aspect?: number;
}

export interface ProductSpecRow {
  label: string;
  value: string;
}

export interface ShowcaseProduct {
  id: ShowcaseProductId;
  name: string;
  tagline: string;
  category: 'Living' | 'Outdoor';
  collectionCategory?: string;
  kind?: string;
  priceLabel: string;
  numericPrice: number;
  image: string;
  imageAspect?: number;
  photoScale?: number;
  sketchSrc?: string | null;
  dimensions: string;
  materials: string;
  leadTime: string;
  warranty: string;
  weatherRating: string;
  highlights: string[];
  specs: ProductSpecRow[];
  swatches: ProductSwatch[];
  callouts?: unknown[];
}

export const FACTORY_VIDEO_SRC = '/showcase/factory-montage.mp4';
export const FACTORY_VIDEO_WEBM_SRC = '/showcase/factory-montage.webm';
export const FACTORY_POSTER_SRC = '/showcase/factory-poster.jpg';

export function filterShowcaseProducts<T extends ShowcaseProduct>(
  products: T[],
  query: string
): T[] {
  return filterProductsByQuery(products, query);
}
