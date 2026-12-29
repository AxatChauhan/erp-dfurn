export interface MatrixSizeInput {
  code: string;
  label: string;
}

export interface MatrixShadeInput {
  code: string;
  name: string;
  isHidden?: boolean;
}

export interface MatrixExistingVariantInput {
  id: string;
  variantKey: string;
  isActive: boolean;
  mrpPaise: number | null;
  checkedById: string | null;
}

export interface MatrixCreateItem {
  variantKey: string;
  sku: string;
  sizeCode: string;
  sizeLabel: string;
  shadeCode: string | null;
  shadeName: string;
  isOwnFabric: boolean;
}

export interface MatrixReactivateItem {
  id: string;
  variantKey: string;
  sizeLabel: string;
  shadeName: string;
}

export interface MatrixDeactivateItem {
  id: string;
  variantKey: string;
}

export function computeVariantMatrixPlan(params: {
  slug: string;
  sizes: MatrixSizeInput[];
  offeredShadeCodes: string[];
  ownFabricSend: boolean;
  ownFabricCollect: boolean;
  existingVariants: MatrixExistingVariantInput[];
  shadeMap: Map<string, MatrixShadeInput>;
}): {
  toCreate: MatrixCreateItem[];
  toReactivate: MatrixReactivateItem[];
  toDeactivate: MatrixDeactivateItem[];
} {
  const slugUpper = params.slug.trim().toUpperCase();
  const visibleShades = params.offeredShadeCodes
    .map((code) => params.shadeMap.get(code))
    .filter((s): s is MatrixShadeInput => Boolean(s && !s.isHidden));

  const allowOwn = Boolean(params.ownFabricSend || params.ownFabricCollect);
  const desired = new Map<string, MatrixCreateItem>();

  for (const size of params.sizes) {
    const sizeCode = size.code.trim();
    if (!sizeCode) continue;
    const sizeLabel = size.label.trim() || sizeCode;

    for (const shade of visibleShades) {
      const variantKey = `${sizeCode}:${shade.code}`;
      desired.set(variantKey, {
        variantKey,
        sku: `${slugUpper}-${sizeCode.toUpperCase()}-${shade.code}`,
        sizeCode,
        sizeLabel,
        shadeCode: shade.code,
        shadeName: shade.name,
        isOwnFabric: false,
      });
    }

    if (allowOwn) {
      const variantKey = `${sizeCode}:own`;
      desired.set(variantKey, {
        variantKey,
        sku: `${slugUpper}-${sizeCode.toUpperCase()}-OWN`,
        sizeCode,
        sizeLabel,
        shadeCode: null,
        shadeName: 'Own Fabric',
        isOwnFabric: true,
      });
    }
  }

  const existingByKey = new Map(params.existingVariants.map((v) => [v.variantKey, v]));
  const toCreate: MatrixCreateItem[] = [];
  const toReactivate: MatrixReactivateItem[] = [];
  const toDeactivate: MatrixDeactivateItem[] = [];

  for (const [key, spec] of desired.entries()) {
    const existing = existingByKey.get(key);
    if (!existing) {
      toCreate.push(spec);
    } else if (!existing.isActive) {
      toReactivate.push({
        id: existing.id,
        variantKey: key,
        sizeLabel: spec.sizeLabel,
        shadeName: spec.shadeName,
      });
    }
  }

  for (const existing of params.existingVariants) {
    if (existing.isActive && !desired.has(existing.variantKey)) {
      toDeactivate.push({
        id: existing.id,
        variantKey: existing.variantKey,
      });
    }
  }

  return { toCreate, toReactivate, toDeactivate };
}
