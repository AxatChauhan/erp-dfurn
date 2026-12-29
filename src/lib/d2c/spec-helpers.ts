export interface NormalizedMasterSpec {
  name: string;
  kind: string;
  value: string;
  values?: string[];
}

export interface NormalizedExtraSpec {
  name: string;
  kind: 'fixed';
  value: string;
}

export function normalizeMasterSpecParam(raw: unknown): NormalizedMasterSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = String(obj.name ?? obj.label ?? obj.key ?? '').trim();
  if (!name) return null;
  return {
    name,
    kind: String(obj.kind || 'fixed'),
    value: String(obj.value ?? obj.defaultValue ?? ''),
    values: Array.isArray(obj.values) ? obj.values.map(String) : undefined,
  };
}

export function normalizeExtraSpecItem(raw: unknown): NormalizedExtraSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = String(obj.name ?? obj.label ?? '').trim();
  const value = String(obj.value ?? '').trim();
  if (!name && !value) return null;
  return { name, kind: 'fixed', value };
}

export function buildEffectiveProductSpecs(input: {
  masterSpecsJson: unknown;
  specsValuesJson: unknown;
  hiddenSpecs: string[];
  extraSpecsJson: unknown;
}): Array<{ label: string; value: string }> {
  const specsObj =
    input.specsValuesJson && typeof input.specsValuesJson === 'object'
      ? (input.specsValuesJson as Record<string, string>)
      : {};
  const hiddenSet = new Set((input.hiddenSpecs || []).map((s) => String(s)));
  const out: Array<{ label: string; value: string }> = [];
  const seenLabels = new Set<string>();

  const masters = Array.isArray(input.masterSpecsJson) ? input.masterSpecsJson : [];
  for (const raw of masters) {
    const m = normalizeMasterSpecParam(raw);
    if (!m || hiddenSet.has(m.name)) continue;
    const val = String(specsObj[m.name] ?? m.value ?? '').trim();
    if (!val) continue;
    out.push({ label: m.name, value: val });
    seenLabels.add(m.name);
  }

  for (const [k, v] of Object.entries(specsObj)) {
    if (hiddenSet.has(k) || seenLabels.has(k)) continue;
    const val = String(v ?? '').trim();
    if (!val) continue;
    out.push({ label: k, value: val });
    seenLabels.add(k);
  }

  const extras = Array.isArray(input.extraSpecsJson) ? input.extraSpecsJson : [];
  for (const raw of extras) {
    const ex = normalizeExtraSpecItem(raw);
    if (!ex || !ex.name || !ex.value) continue;
    out.push({ label: ex.name, value: ex.value });
  }

  return out;
}
