export interface StructuredProcessStep {
  processId?: string;
  code?: string;
  name: string;
  minutes: number;
  laborCostInr: number;
  energyCostInr: number;
  notes?: string;
}

export interface ProcessCatalogRef {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  defaultMinutes: number;
  laborCostInr: number;
  energyCostInr: number;
}

export interface StructuredBomPart {
  code: string;
  name: string;
  l: number;
  w: number;
  thk: number;
  sourcing: string;
  materialId?: string;
  materialCode?: string;
  materialName?: string;
  uom?: string;
  qtyPerUnit: number;
  wastagePct?: number;
}

export interface RawMaterialCostRef {
  id: string;
  code: string;
  name: string;
  uom?: string;
  unitCostPaise: number;
}

export function normalizeProcessStep(
  raw: unknown,
  byId: Map<string, ProcessCatalogRef>,
  byName: Map<string, ProcessCatalogRef>
): StructuredProcessStep | null {
  if (typeof raw === 'string') {
    const clean = raw.trim();
    if (!clean) return null;
    const hit = byName.get(clean.toLowerCase());
    if (hit) {
      return {
        processId: hit.id,
        code: hit.code,
        name: hit.name,
        minutes: hit.defaultMinutes,
        laborCostInr: hit.laborCostInr,
        energyCostInr: hit.energyCostInr,
      };
    }
    return {
      name: clean,
      minutes: 20,
      laborCostInr: 100,
      energyCostInr: 15,
    };
  }
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const hit =
    (obj.processId ? byId.get(String(obj.processId)) : undefined) ||
    (obj.name ? byName.get(String(obj.name).trim().toLowerCase()) : undefined);
  const name = String(obj.name ?? hit?.name ?? '').trim();
  if (!name) return null;
  return {
    processId: obj.processId ? String(obj.processId) : hit?.id,
    code: obj.code ? String(obj.code) : hit?.code,
    name,
    minutes: obj.minutes != null ? Math.max(0, Number(obj.minutes)) : hit?.defaultMinutes ?? 20,
    laborCostInr:
      obj.laborCostInr != null ? Math.max(0, Number(obj.laborCostInr)) : hit?.laborCostInr ?? 100,
    energyCostInr:
      obj.energyCostInr != null ? Math.max(0, Number(obj.energyCostInr)) : hit?.energyCostInr ?? 15,
    notes: obj.notes ? String(obj.notes) : undefined,
  };
}

export function normalizeProcessChartMap(
  rawChart: unknown,
  catalog: ProcessCatalogRef[] = []
): Record<string, StructuredProcessStep[]> {
  if (!rawChart || typeof rawChart !== 'object' || Array.isArray(rawChart)) return {};
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const byName = new Map(catalog.map((p) => [p.name.trim().toLowerCase(), p]));
  const out: Record<string, StructuredProcessStep[]> = {};

  for (const [deptId, stepsRaw] of Object.entries(rawChart as Record<string, unknown>)) {
    if (!Array.isArray(stepsRaw)) continue;
    const steps: StructuredProcessStep[] = [];
    for (const s of stepsRaw) {
      const normalized = normalizeProcessStep(s, byId, byName);
      if (normalized) steps.push(normalized);
    }
    out[deptId] = steps;
  }
  return out;
}

export function computeProcessChartCostInr(
  processChart: Record<string, Array<StructuredProcessStep | string>>
): {
  totalLaborCostInr: number;
  totalEnergyCostInr: number;
  totalMinutes: number;
  stepCount: number;
} {
  let totalLaborCostInr = 0;
  let totalEnergyCostInr = 0;
  let totalMinutes = 0;
  let stepCount = 0;

  for (const list of Object.values(processChart || {})) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      stepCount++;
      if (typeof item === 'string') {
        totalMinutes += 20;
        totalLaborCostInr += 100;
        totalEnergyCostInr += 15;
      } else if (item && typeof item === 'object') {
        totalMinutes += Math.max(0, Number(item.minutes || 0));
        totalLaborCostInr += Math.max(0, Number(item.laborCostInr || 0));
        totalEnergyCostInr += Math.max(0, Number(item.energyCostInr || 0));
      }
    }
  }

  return {
    totalLaborCostInr: Math.round(totalLaborCostInr * 100) / 100,
    totalEnergyCostInr: Math.round(totalEnergyCostInr * 100) / 100,
    totalMinutes: Math.round(totalMinutes),
    stepCount,
  };
}

export function computeBomMaterialCostInr(
  parts: Array<Partial<StructuredBomPart>>,
  materials: RawMaterialCostRef[]
): {
  totalMaterialCostInr: number;
  mappedCount: number;
  unmappedCount: number;
} {
  const byId = new Map(materials.map((m) => [m.id, m]));
  const byCode = new Map(materials.map((m) => [m.code.trim().toUpperCase(), m]));

  let totalMaterialCostInr = 0;
  let mappedCount = 0;
  let unmappedCount = 0;

  for (const part of parts || []) {
    const mat =
      (part.materialId ? byId.get(part.materialId) : undefined) ||
      (part.materialCode ? byCode.get(String(part.materialCode).trim().toUpperCase()) : undefined);
    if (!mat) {
      unmappedCount++;
      continue;
    }
    mappedCount++;
    const rawQty = part.qtyPerUnit == null ? 1 : Number(part.qtyPerUnit);
    const qty = Number.isFinite(rawQty) ? Math.max(0, rawQty) : 0;
    const rawWastage = Number(part.wastagePct ?? 0);
    const wastageFactor = 1 + (Number.isFinite(rawWastage) ? Math.max(0, rawWastage) : 0) / 100;
    const unitInr = (mat.unitCostPaise || 0) / 100;
    totalMaterialCostInr += qty * wastageFactor * unitInr;
  }

  return {
    totalMaterialCostInr: Math.round(totalMaterialCostInr * 100) / 100,
    mappedCount,
    unmappedCount,
  };
}

export function collectAllBomParts(rawBom: unknown): StructuredBomPart[] {
  if (!rawBom || typeof rawBom !== 'object') return [];
  const sections = (rawBom as Record<string, unknown>).sections;
  if (!sections || typeof sections !== 'object') return [];
  const out: StructuredBomPart[] = [];
  for (const sec of Object.values(sections as Record<string, unknown>)) {
    if (!sec || typeof sec !== 'object') continue;
    const list = (sec as Record<string, unknown>).parts;
    if (!Array.isArray(list)) continue;
    for (const p of list) {
      if (!p || typeof p !== 'object') continue;
      const obj = p as Record<string, unknown>;
      out.push({
        code: String(obj.code || ''),
        name: String(obj.name || ''),
        l: Number(obj.l || 0),
        w: Number(obj.w || 0),
        thk: Number(obj.thk || 0),
        sourcing: String(obj.sourcing || 'in-house'),
        materialId: obj.materialId ? String(obj.materialId) : undefined,
        materialCode: obj.materialCode ? String(obj.materialCode) : undefined,
        materialName: obj.materialName ? String(obj.materialName) : undefined,
        uom: obj.uom ? String(obj.uom) : undefined,
        qtyPerUnit: obj.qtyPerUnit != null ? Number(obj.qtyPerUnit) : 1,
        wastagePct: obj.wastagePct != null ? Number(obj.wastagePct) : 0,
      });
    }
  }
  return out;
}

export function buildInitialProcessChartAndBom(input: {
  productCode: string;
  selectedProcesses?: ProcessCatalogRef[];
  selectedMaterials?: Array<{
    materialId: string;
    materialCode: string;
    materialName: string;
    uom?: string;
    qtyPerUnit: number;
    wastagePct?: number;
  }>;
}): {
  processChart: Record<string, StructuredProcessStep[]>;
  bom: {
    configured: boolean;
    sections: {
      assembly: { parts: StructuredBomPart[] };
      consumables: { parts: StructuredBomPart[] };
    };
  };
} {
  const processChart: Record<string, StructuredProcessStep[]> = {};
  for (const proc of input.selectedProcesses || []) {
    if (!proc || !proc.departmentId) continue;
    const list = processChart[proc.departmentId] ?? [];
    list.push({
      processId: proc.id,
      code: proc.code,
      name: proc.name,
      minutes: Number(proc.defaultMinutes || 0),
      laborCostInr: Number(proc.laborCostInr || 0),
      energyCostInr: Number(proc.energyCostInr || 0),
    });
    processChart[proc.departmentId] = list;
  }

  const consumableParts: StructuredBomPart[] = (input.selectedMaterials || [])
    .filter((m) => m && m.materialId && Number(m.qtyPerUnit) > 0)
    .map((m, idx) => ({
      code: `${input.productCode || 'PRD'}-M${String(idx + 1).padStart(2, '0')}`,
      name: m.materialName,
      l: 0,
      w: 0,
      thk: 0,
      sourcing: 'in-house',
      materialId: m.materialId,
      materialCode: m.materialCode,
      materialName: m.materialName,
      uom: m.uom || 'Units',
      qtyPerUnit: Number(m.qtyPerUnit),
      wastagePct: Number(m.wastagePct ?? 0),
    }));

  return {
    processChart,
    bom: {
      configured: consumableParts.length > 0,
      sections: {
        assembly: { parts: [] },
        consumables: { parts: consumableParts },
      },
    },
  };
}

export function computeCostingSummary(input: {
  materialCost: number;
  labourCost: number;
  energyCost: number;
  overheadsPct: number;
  commissionPct: number;
  baseSellingRate: number;
}): {
  primeCost: number;
  overheadsCost: number;
  commissionCost: number;
  totalCost: number;
  marginPct: number;
} {
  const mat = Number.isFinite(Number(input.materialCost)) ? Math.max(0, Number(input.materialCost)) : 0;
  const lab = Number.isFinite(Number(input.labourCost)) ? Math.max(0, Number(input.labourCost)) : 0;
  const eng = Number.isFinite(Number(input.energyCost)) ? Math.max(0, Number(input.energyCost)) : 0;
  const ovhPct = Number.isFinite(Number(input.overheadsPct)) ? Math.max(0, Number(input.overheadsPct)) : 0;
  const comPct = Number.isFinite(Number(input.commissionPct)) ? Math.max(0, Number(input.commissionPct)) : 0;
  const rate = Number.isFinite(Number(input.baseSellingRate)) ? Math.max(0, Number(input.baseSellingRate)) : 0;

  const primeCost = Math.round(mat + lab + eng);
  const overheadsCost = Math.round(primeCost * (ovhPct / 100));
  const commissionCost = Math.round(rate * (comPct / 100));
  const totalCost = Math.round(primeCost + overheadsCost + commissionCost);
  const marginPct = rate > 0 ? Math.round(((rate - totalCost) / rate) * 1000) / 10 : 0;

  return {
    primeCost,
    overheadsCost,
    commissionCost,
    totalCost,
    marginPct,
  };
}

export function resolveCostingRollupPatch(
  current: { materialCost: number; labourCost: number; energyCost: number },
  bomRollup: { totalMaterialCostInr: number; mappedCount: number; unmappedCount: number },
  processRollup: { totalLaborCostInr: number; totalEnergyCostInr: number; stepCount: number }
): { materialCost: number; labourCost: number; energyCost: number } {
  return {
    materialCost:
      bomRollup.mappedCount > 0 ? Math.round(bomRollup.totalMaterialCostInr) : Number(current.materialCost || 0),
    labourCost:
      processRollup.stepCount > 0 ? Math.round(processRollup.totalLaborCostInr) : Number(current.labourCost || 0),
    energyCost:
      processRollup.stepCount > 0 ? Math.round(processRollup.totalEnergyCostInr) : Number(current.energyCost || 0),
  };
}
