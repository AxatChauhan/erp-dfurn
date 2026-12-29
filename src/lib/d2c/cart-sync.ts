export interface CartSyncRow {
  slug: string;
  sizeCode: string;
  shadeCode?: string | null;
  swatchName?: string | null;
  qty: number;
}

export function mergeCartSyncItems(
  localItems: CartSyncRow[],
  serverItems: CartSyncRow[]
): CartSyncRow[] {
  const map = new Map<string, CartSyncRow>();
  const keyOf = (item: CartSyncRow) =>
    `${item.slug}::${item.sizeCode || 'std'}::${item.shadeCode || ''}`;

  for (const s of serverItems) {
    const key = keyOf(s);
    map.set(key, {
      slug: s.slug,
      sizeCode: s.sizeCode || 'std',
      shadeCode: s.shadeCode || null,
      swatchName: s.swatchName || null,
      qty: Math.max(1, Math.round(Number(s.qty || 1))),
    });
  }

  for (const l of localItems) {
    const key = keyOf(l);
    const existing = map.get(key);
    if (existing) {
      existing.qty = Math.min(20, existing.qty + Math.max(1, Math.round(Number(l.qty || 1))));
      if (l.swatchName && !existing.swatchName) existing.swatchName = l.swatchName;
    } else {
      map.set(key, {
        slug: l.slug,
        sizeCode: l.sizeCode || 'std',
        shadeCode: l.shadeCode || null,
        swatchName: l.swatchName || null,
        qty: Math.max(1, Math.round(Number(l.qty || 1))),
      });
    }
  }

  return Array.from(map.values());
}
