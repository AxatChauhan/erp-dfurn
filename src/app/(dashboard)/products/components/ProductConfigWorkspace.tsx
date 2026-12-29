'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  X,
  Check,
  AlertCircle,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Save,
  Calculator,
  Workflow,
  Boxes,
} from 'lucide-react';
import {
  computeBomMaterialCostInr,
  computeCostingSummary,
  computeProcessChartCostInr,
  normalizeProcessChartMap,
  resolveCostingRollupPatch,
  type ProcessCatalogRef,
  type RawMaterialCostRef,
  type StructuredBomPart,
  type StructuredProcessStep,
} from '@/lib/products/process-bom-rules';

interface RawMaterialOption extends RawMaterialCostRef {
  category: string;
  availableQty: number;
  reorderLevel: number;
  unitCostInr: number;
}

interface ProductConfigWorkspaceProps {
  isOpen: boolean;
  onClose: () => void;
  entityId: string;
  entityType: 'master-products' | 'variants';
  initialStep?: string;
}

export default function ProductConfigWorkspace({
  isOpen,
  onClose,
  entityId,
  entityType,
  initialStep = 'process',
}: ProductConfigWorkspaceProps) {
  const [currentStep, setCurrentStep] = useState<string>(initialStep);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const [entity, setEntity] = useState<any>(null);
  const [availableProcesses, setAvailableProcesses] = useState<ProcessCatalogRef[]>([]);
  const [rawMaterials, setRawMaterials] = useState<RawMaterialOption[]>([]);
  const [customStepInputs, setCustomStepInputs] = useState<Record<string, string>>({});
  const [selectedPresetByDept, setSelectedPresetByDept] = useState<Record<string, string>>({});

  // Configuration state buffers
  const [processChart, setProcessChart] = useState<Record<string, StructuredProcessStep[]>>({});
  const [assemblyParts, setAssemblyParts] = useState<StructuredBomPart[]>([]);
  const [consumableParts, setConsumableParts] = useState<StructuredBomPart[]>([]);
  const [packingBoxes, setPackingBoxes] = useState<any[]>([]);
  const [costing, setCosting] = useState<any>({
    materialCost: 0,
    labourCost: 800,
    energyCost: 150,
    overheadsPct: 10,
    commissionPct: 5,
  });

  const fetchConfig = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/products/config?entityType=${entityType}&id=${entityId}`);
      const data = await res.json();
      if (data.ok) {
        const procs: ProcessCatalogRef[] = Array.isArray(data.availableProcesses)
          ? data.availableProcesses
          : [];
        const mats: RawMaterialOption[] = Array.isArray(data.rawMaterials) ? data.rawMaterials : [];
        setAvailableProcesses(procs);
        setRawMaterials(mats);
        setEntity(data.entity);
        setProcessChart(normalizeProcessChartMap(data.entity.processChart || {}, procs));
        setAssemblyParts(data.entity.bom?.sections?.assembly?.parts || []);
        setConsumableParts(data.entity.bom?.sections?.consumables?.parts || []);
        setPackingBoxes(data.entity.packingList?.boxes || []);
        if (data.entity.costing) setCosting(data.entity.costing);
      } else {
        setError(data.error);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load configuration');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchConfig();
      if (initialStep) setCurrentStep(initialStep);
    }
  }, [isOpen, entityId, entityType]);

  const allBomParts = useMemo(
    () => [...assemblyParts, ...consumableParts],
    [assemblyParts, consumableParts]
  );

  const bomRollup = useMemo(
    () => computeBomMaterialCostInr(allBomParts, rawMaterials),
    [allBomParts, rawMaterials]
  );

  const processRollup = useMemo(
    () => computeProcessChartCostInr(processChart),
    [processChart]
  );

  const liveCostSummary = useMemo(
    () =>
      computeCostingSummary({
        materialCost: Number(costing.materialCost || 0),
        labourCost: Number(costing.labourCost || 0),
        energyCost: Number(costing.energyCost || 0),
        overheadsPct: Number(costing.overheadsPct || 0),
        commissionPct: Number(costing.commissionPct || 0),
        baseSellingRate: Number(entity?.baseSellingRate || 0),
      }),
    [costing, entity?.baseSellingRate]
  );

  if (!isOpen) return null;

  const isVariant = entityType === 'variants';

  const steps = [
    { key: 'process', n: 1, label: 'Process Chart', hint: 'Premade operations' },
    { key: 'bom', n: 2, label: 'Bill of Materials', hint: 'Parts & consumables' },
    { key: 'mapping', n: 3, label: 'Raw Material Mapping', hint: 'Inventory linkage' },
    { key: 'packing', n: 4, label: 'Packing List', hint: 'Boxes & shipments' },
    ...(isVariant ? [{ key: 'costing', n: 5, label: 'Costing', hint: 'Margin & pricing' }] : []),
  ];

  const handleSaveCurrentStep = async () => {
    try {
      setSaving(true);
      setError(null);

      let payloadData: any = null;
      let targetStep = currentStep;

      if (currentStep === 'process') {
        payloadData = processChart;
      } else if (currentStep === 'bom' || currentStep === 'mapping') {
        targetStep = 'bom';
        payloadData = {
          configured: assemblyParts.length + consumableParts.length > 0,
          sections: {
            assembly: { parts: assemblyParts },
            consumables: { parts: consumableParts },
          },
        };
      } else if (currentStep === 'packing') {
        payloadData = {
          configured: packingBoxes.length > 0,
          boxes: packingBoxes,
        };
      } else if (currentStep === 'costing') {
        payloadData = {
          ...costing,
          totalCost: liveCostSummary.totalCost,
          marginPct: liveCostSummary.marginPct,
        };
      }

      if (payloadData !== null) {
        const res = await fetch('/api/products/config', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            entityType,
            id: entityId,
            step: targetStep,
            data: payloadData,
          }),
        });
        const data = await res.json();
        if (!data.ok) {
          setError(data.error);
          return;
        }
        setEntity((prev: any) =>
          prev
            ? {
                ...prev,
                ...(targetStep === 'process'
                  ? { processChart: payloadData }
                  : targetStep === 'bom'
                    ? { bom: payloadData }
                    : targetStep === 'packing'
                      ? { packingList: payloadData }
                      : { costing: payloadData }),
              }
            : prev
        );
      }

      setSuccessToast('Step saved successfully');
      setTimeout(() => setSuccessToast(null), 2500);
    } catch (err: any) {
      setError(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const addPremadeProcessStep = (deptId: string, proc: ProcessCatalogRef) => {
    const seq = processChart[deptId] || [];
    setProcessChart({
      ...processChart,
      [deptId]: [
        ...seq,
        {
          processId: proc.id,
          code: proc.code,
          name: proc.name,
          minutes: proc.defaultMinutes,
          laborCostInr: proc.laborCostInr,
          energyCostInr: proc.energyCostInr,
        },
      ],
    });
  };

  const addCustomProcessStep = (deptId: string) => {
    const text = (customStepInputs[deptId] || '').trim();
    if (!text) return;
    const seq = processChart[deptId] || [];
    setProcessChart({
      ...processChart,
      [deptId]: [
        ...seq,
        { name: text, minutes: 20, laborCostInr: 120, energyCostInr: 20 },
      ],
    });
    setCustomStepInputs((prev) => ({ ...prev, [deptId]: '' }));
  };

  const moveProcessStep = (deptId: string, idx: number, dir: -1 | 1) => {
    const seq = [...(processChart[deptId] || [])];
    const target = idx + dir;
    if (target < 0 || target >= seq.length) return;
    [seq[idx], seq[target]] = [seq[target], seq[idx]];
    setProcessChart({ ...processChart, [deptId]: seq });
  };

  const updateBomMaterialLink = (
    section: 'assembly' | 'consumables',
    idx: number,
    materialId: string
  ) => {
    const mat = rawMaterials.find((m) => m.id === materialId);
    const updater = (prev: StructuredBomPart[]) =>
      prev.map((part, i) => {
        if (i !== idx) return part;
        if (!mat) {
          return {
            ...part,
            materialId: undefined,
            materialCode: undefined,
            materialName: undefined,
            uom: undefined,
          };
        }
        return {
          ...part,
          materialId: mat.id,
          materialCode: mat.code,
          materialName: mat.name,
          uom: mat.uom,
        };
      });
    if (section === 'assembly') setAssemblyParts(updater);
    else setConsumableParts(updater);
  };

  const applyRollupToCosting = () => {
    if (bomRollup.mappedCount === 0 && processRollup.stepCount === 0) {
      setError('Map raw materials or add premade processes before calculating.');
      return;
    }
    const patch = resolveCostingRollupPatch(costing, bomRollup, processRollup);
    setCosting({ ...costing, ...patch });
    setSuccessToast(
      bomRollup.unmappedCount > 0
        ? `Updated from ${bomRollup.mappedCount} mapped materials (${bomRollup.unmappedCount} unmapped skipped).`
        : 'Costing updated from mapped BOM & processes.'
    );
    setTimeout(() => setSuccessToast(null), 2500);
  };

  return (
    <div className="fixed inset-0 z-[1500] bg-white flex flex-col overflow-hidden select-none">
      {/* Top Bar */}
      <div className="h-16 border-b border-gray-200 bg-[#000000] text-white px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Exit Workspace"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#FF7700]">
                PRODUCT CONFIGURATION WORKSPACE
              </span>
              <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full text-white font-mono">
                {isVariant ? 'VARIANT' : 'MASTER'}
              </span>
            </div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <span>{entity?.name || 'Loading...'}</span>
              <span className="text-xs font-mono text-gray-400">({entity?.code})</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSaveCurrentStep}
            disabled={saving}
            className="px-4 py-2 bg-[#FF7700] hover:bg-[#e56a00] text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
          >
            <Save size={15} />
            <span>{saving ? 'Saving...' : 'Save Step'}</span>
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Stepper Navigation */}
      <div className="bg-[#FAF8F5] border-b border-[#E5DFD3] px-6 py-2.5 flex items-center justify-between overflow-x-auto shrink-0">
        <div className="flex items-center gap-2 sm:gap-3">
          {steps.map((st) => (
            <button
              key={st.key}
              onClick={() => setCurrentStep(st.key)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                currentStep === st.key
                  ? 'bg-[#000000] text-white shadow-xs'
                  : 'text-gray-600 hover:bg-gray-200/60'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
                {st.n}
              </span>
              <span>{st.label}</span>
            </button>
          ))}
        </div>

        {successToast && (
          <span className="text-xs font-bold text-[#27AE60] bg-[#E8F8EE] px-3 py-1 rounded-full flex items-center gap-1.5">
            <Check size={14} /> {successToast}
          </span>
        )}
      </div>

      {/* Workspace Body */}
      <div className="flex-1 p-6 sm:p-8 overflow-y-auto bg-[#FAF8F5] max-w-6xl w-full mx-auto flex flex-col gap-6">
        {loading && (
          <div className="p-6 bg-white border border-[#E5DFD3] rounded-2xl text-xs text-[#6B7280]">
            Loading processes, BOM, and raw materials...
          </div>
        )}

        {error && (
          <div className="p-4 bg-[#FEECEC] border border-[#E74C3C]/30 rounded-2xl flex items-center gap-2 text-xs text-[#E74C3C]">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: PROCESS CHART */}
        {!loading && currentStep === 'process' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-3">
              <div>
                <h3 className="text-lg font-black text-[#000000] tracking-tight">
                  1. Premade Process Sequences
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Select premade factory operations per department ({processRollup.stepCount} steps ·{' '}
                  {processRollup.totalMinutes} mins · Labor ₹{processRollup.totalLaborCostInr} · Energy ₹
                  {processRollup.totalEnergyCostInr}).
                </p>
              </div>
              <Link
                href="/products/processes"
                target="_blank"
                className="h-8 px-3 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-xs font-semibold inline-flex items-center gap-1.5 text-[#000000]"
              >
                <Workflow size={14} />
                <span>Manage Premade Processes ↗</span>
              </Link>
            </div>

            {(!entity?.departments || entity.departments.length === 0) && (
              <div className="p-6 bg-white border border-[#E5DFD3] rounded-2xl text-xs text-[#6B7280]">
                No production departments are linked to this product yet.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {entity?.departments?.map((dept: any) => {
                const seq = processChart[dept.id] || [];
                const deptPresets = availableProcesses.filter((p) => p.departmentId === dept.id);
                const otherPresets = availableProcesses.filter((p) => p.departmentId !== dept.id);
                const pickerVal = selectedPresetByDept[dept.id] || '';

                return (
                  <div
                    key={dept.id}
                    className="p-5 bg-white rounded-2xl border border-[#E5DFD3] shadow-xs flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-2">
                      <div>
                        <span className="font-extrabold text-xs text-[#000000] uppercase tracking-wide">
                          {dept.name}
                        </span>
                        <div className="text-[11px] text-[#6B7280]">
                          {seq.length} operations ·{' '}
                          {seq.reduce((s, x) => s + Number(x.minutes || 0), 0)} mins
                        </div>
                      </div>
                    </div>

                    {/* Premade Process Picker */}
                    <div className="flex gap-2">
                      <select
                        value={pickerVal}
                        onChange={(e) => {
                          const procId = e.target.value;
                          setSelectedPresetByDept((prev) => ({ ...prev, [dept.id]: '' }));
                          const hit = availableProcesses.find((p) => p.id === procId);
                          if (hit) addPremadeProcessStep(dept.id, hit);
                        }}
                        className="flex-1 h-9 px-2.5 border border-[#D8D3CB] rounded-lg text-xs bg-[#FAF8F5]"
                      >
                        <option value="">+ Add premade process...</option>
                        {deptPresets.length > 0 && (
                          <optgroup label={`${dept.name} Standard Processes`}>
                            {deptPresets.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.code} · {p.name} ({p.defaultMinutes}m · ₹{p.laborCostInr})
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {otherPresets.length > 0 && (
                          <optgroup label="Other Departments">
                            {otherPresets.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.code} · {p.name} ({p.defaultMinutes}m · ₹{p.laborCostInr})
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>

                    {/* Step Sequence List */}
                    <div className="flex flex-col gap-1.5 min-h-[120px]">
                      {seq.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#6B7280] border border-dashed border-[#D8D3CB] rounded-xl">
                          Pick premade processes above or enter a custom step below.
                        </div>
                      ) : (
                        seq.map((stepObj, sIdx) => (
                          <div
                            key={`${stepObj.code || stepObj.name}-${sIdx}`}
                            className="p-2.5 bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-5 h-5 rounded-md bg-[#000000] font-bold text-[10px] flex items-center justify-center text-white shrink-0">
                                  {sIdx + 1}
                                </span>
                                <span className="font-bold text-[#000000] truncate">
                                  {stepObj.name}
                                </span>
                                {stepObj.code && (
                                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#E5DFD3] text-[#6B7280]">
                                    {stepObj.code}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={sIdx === 0}
                                  onClick={() => moveProcessStep(dept.id, sIdx, -1)}
                                  className="p-1 text-[#6B7280] hover:text-[#000000] disabled:opacity-30 cursor-pointer"
                                  title="Move up"
                                >
                                  <ArrowUp size={12} />
                                </button>
                                <button
                                  type="button"
                                  disabled={sIdx === seq.length - 1}
                                  onClick={() => moveProcessStep(dept.id, sIdx, 1)}
                                  className="p-1 text-[#6B7280] hover:text-[#000000] disabled:opacity-30 cursor-pointer"
                                  title="Move down"
                                >
                                  <ArrowDown size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProcessChart({
                                      ...processChart,
                                      [dept.id]: seq.filter((_, i) => i !== sIdx),
                                    });
                                  }}
                                  className="p-1 text-[#6B7280] hover:text-[#E74C3C] cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <label className="text-[10.5px] text-[#6B7280]">
                                Mins
                                <input
                                  type="number"
                                  min={0}
                                  value={stepObj.minutes}
                                  onChange={(e) => {
                                    const copy = [...seq];
                                    copy[sIdx] = { ...copy[sIdx], minutes: Number(e.target.value || 0) };
                                    setProcessChart({ ...processChart, [dept.id]: copy });
                                  }}
                                  className="mt-0.5 w-full h-7 px-2 rounded border border-[#D8D3CB] bg-white text-[11.5px] text-[#000000]"
                                />
                              </label>
                              <label className="text-[10.5px] text-[#6B7280]">
                                Labor ₹
                                <input
                                  type="number"
                                  min={0}
                                  value={stepObj.laborCostInr}
                                  onChange={(e) => {
                                    const copy = [...seq];
                                    copy[sIdx] = { ...copy[sIdx], laborCostInr: Number(e.target.value || 0) };
                                    setProcessChart({ ...processChart, [dept.id]: copy });
                                  }}
                                  className="mt-0.5 w-full h-7 px-2 rounded border border-[#D8D3CB] bg-white text-[11.5px] text-[#000000]"
                                />
                              </label>
                              <label className="text-[10.5px] text-[#6B7280]">
                                Energy ₹
                                <input
                                  type="number"
                                  min={0}
                                  value={stepObj.energyCostInr}
                                  onChange={(e) => {
                                    const copy = [...seq];
                                    copy[sIdx] = { ...copy[sIdx], energyCostInr: Number(e.target.value || 0) };
                                    setProcessChart({ ...processChart, [dept.id]: copy });
                                  }}
                                  className="mt-0.5 w-full h-7 px-2 rounded border border-[#D8D3CB] bg-white text-[11.5px] text-[#000000]"
                                />
                              </label>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Inline custom op adder */}
                    <div className="flex gap-2 pt-2 border-t border-[#E5DFD3]">
                      <input
                        type="text"
                        value={customStepInputs[dept.id] || ''}
                        onChange={(e) =>
                          setCustomStepInputs((prev) => ({ ...prev, [dept.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addCustomProcessStep(dept.id);
                          }
                        }}
                        placeholder="Custom operation (optional)..."
                        className="flex-1 h-8 px-2.5 border border-[#D8D3CB] rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addCustomProcessStep(dept.id)}
                        className="h-8 px-3 rounded-lg bg-[#000000] text-white text-xs font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: BILL OF MATERIALS (BOM) */}
        {!loading && currentStep === 'bom' && (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
              <div>
                <h3 className="text-lg font-black text-[#000000] tracking-tight">
                  2. Bill of Materials (Cut-List &amp; Consumables)
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Define structural parts (L × B × H mm) and general consumables (foam, glue, hardware, packaging), then link them to raw material inventory in Step 3.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const pNum = String(assemblyParts.length + 1).padStart(2, '0');
                  const newCode = `${entity?.code}-P${pNum}`;
                  setAssemblyParts([
                    ...assemblyParts,
                    {
                      code: newCode,
                      name: 'New Panel / Frame Part',
                      sourcing: 'in-house',
                      l: 800,
                      w: 400,
                      thk: 18,
                      qtyPerUnit: 1,
                      wastagePct: 5,
                    },
                  ]);
                }}
                className="px-4 py-2 bg-[#FF7700] hover:bg-[#e56a00] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus size={15} /> Add Structural Part
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-[#E5DFD3] shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[760px]">
                <thead>
                  <tr className="bg-[#FAF8F5] border-b border-[#E5DFD3] text-[#6B7280] font-bold uppercase tracking-wider text-[10px]">
                    <th className="p-3 pl-4">Part Code</th>
                    <th className="p-3">Component Name</th>
                    <th className="p-3">L × B × H (mm)</th>
                    <th className="p-3">Qty / Unit</th>
                    <th className="p-3">Sourcing</th>
                    <th className="p-3 pr-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD3]/60">
                  {assemblyParts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-[#6B7280]">
                        No structural parts in BOM yet.
                      </td>
                    </tr>
                  ) : (
                    assemblyParts.map((p, idx) => (
                      <tr key={`${p.code}-${idx}`} className="hover:bg-[#FAF8F5]/60">
                        <td className="p-3 pl-4 font-mono font-bold text-[#000000]">{p.code}</td>
                        <td className="p-3">
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) => {
                              const copy = [...assemblyParts];
                              copy[idx] = { ...copy[idx], name: e.target.value };
                              setAssemblyParts(copy);
                            }}
                            className="w-full h-8 px-2 border border-[#D8D3CB] rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1 font-mono">
                            <input
                              type="number"
                              value={p.l || 0}
                              onChange={(e) => {
                                const copy = [...assemblyParts];
                                copy[idx] = { ...copy[idx], l: Number(e.target.value || 0) };
                                setAssemblyParts(copy);
                              }}
                              className="w-16 h-8 px-1.5 border border-[#D8D3CB] rounded text-xs"
                            />
                            <span>×</span>
                            <input
                              type="number"
                              value={p.w || 0}
                              onChange={(e) => {
                                const copy = [...assemblyParts];
                                copy[idx] = { ...copy[idx], w: Number(e.target.value || 0) };
                                setAssemblyParts(copy);
                              }}
                              className="w-16 h-8 px-1.5 border border-[#D8D3CB] rounded text-xs"
                            />
                            <span>×</span>
                            <input
                              type="number"
                              value={p.thk || 18}
                              onChange={(e) => {
                                const copy = [...assemblyParts];
                                copy[idx] = { ...copy[idx], thk: Number(e.target.value || 0) };
                                setAssemblyParts(copy);
                              }}
                              className="w-14 h-8 px-1.5 border border-[#D8D3CB] rounded text-xs"
                            />
                            <span className="text-[10.5px] text-[#6B7280]">mm</span>
                          </div>
                        </td>
                        <td className="p-3">
                          <input
                            type="number"
                            step="0.1"
                            min={0}
                            value={p.qtyPerUnit ?? 1}
                            onChange={(e) => {
                              const copy = [...assemblyParts];
                              copy[idx] = { ...copy[idx], qtyPerUnit: Number(e.target.value || 0) };
                              setAssemblyParts(copy);
                            }}
                            className="w-20 h-8 px-2 border border-[#D8D3CB] rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-3">
                          <select
                            value={p.sourcing || 'in-house'}
                            onChange={(e) => {
                              const copy = [...assemblyParts];
                              copy[idx] = { ...copy[idx], sourcing: e.target.value };
                              setAssemblyParts(copy);
                            }}
                            className="h-8 px-2 border border-[#D8D3CB] rounded-lg text-xs bg-white"
                          >
                            <option value="in-house">In-house</option>
                            <option value="outsourced">Outsourced</option>
                            <option value="both">Both</option>
                          </select>
                        </td>
                        <td className="p-3 pr-4 text-right">
                          <button
                            type="button"
                            onClick={() => setAssemblyParts(assemblyParts.filter((_, i) => i !== idx))}
                            className="p-1.5 text-[#6B7280] hover:text-[#E74C3C] cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Consumables & Hardware Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-[#000000]">
                    Consumables, Hardware, Foam &amp; Packaging Materials
                  </h4>
                  <p className="text-[11.5px] text-[#6B7280]">
                    Non-cut-list items needed per unit (screws, hinges, adhesive, 40D foam, corrugated cartons).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const cNum = String(consumableParts.length + 1).padStart(2, '0');
                    setConsumableParts([
                      ...consumableParts,
                      {
                        code: `${entity?.code}-C${cNum}`,
                        name: 'Hardware / Consumable Item',
                        sourcing: 'in-house',
                        l: 0,
                        w: 0,
                        thk: 0,
                        qtyPerUnit: 1,
                        wastagePct: 0,
                      },
                    ]);
                  }}
                  className="h-8 px-3 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Add Consumable</span>
                </button>
              </div>

              {consumableParts.length > 0 && (
                <div className="bg-white rounded-2xl border border-[#E5DFD3] shadow-xs overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#FAF8F5] border-b border-[#E5DFD3] text-[#6B7280] font-bold uppercase text-[10px]">
                        <th className="p-3 pl-4">Code</th>
                        <th className="p-3">Consumable Name</th>
                        <th className="p-3">Qty / Unit</th>
                        <th className="p-3 pr-4 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DFD3]/60">
                      {consumableParts.map((c, idx) => (
                        <tr key={`${c.code}-${idx}`}>
                          <td className="p-3 pl-4 font-mono font-bold text-[#000000]">{c.code}</td>
                          <td className="p-3">
                            <input
                              type="text"
                              value={c.name}
                              onChange={(e) => {
                                const copy = [...consumableParts];
                                copy[idx] = { ...copy[idx], name: e.target.value };
                                setConsumableParts(copy);
                              }}
                              className="w-full h-8 px-2 border border-[#D8D3CB] rounded-lg text-xs"
                            />
                          </td>
                          <td className="p-3">
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              value={c.qtyPerUnit ?? 1}
                              onChange={(e) => {
                                const copy = [...consumableParts];
                                copy[idx] = { ...copy[idx], qtyPerUnit: Number(e.target.value || 0) };
                                setConsumableParts(copy);
                              }}
                              className="w-24 h-8 px-2 border border-[#D8D3CB] rounded-lg text-xs"
                            />
                          </td>
                          <td className="p-3 pr-4 text-right">
                            <button
                              type="button"
                              onClick={() => setConsumableParts(consumableParts.filter((_, i) => i !== idx))}
                              className="p-1.5 text-[#6B7280] hover:text-[#E74C3C] cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 3: RAW MATERIAL MAPPING */}
        {!loading && currentStep === 'mapping' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-3">
              <div>
                <h3 className="text-lg font-black text-[#000000] tracking-tight">
                  3. Raw Material Inventory Mapping
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Link each BOM component and consumable to an active raw material in{' '}
                  <Link href="/inventory" target="_blank" className="font-semibold text-[#FF7700] underline">
                    Raw Material Inventory
                  </Link>{' '}
                  so D2C orders automatically check &amp; reserve exact stock.
                </p>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-semibold text-[#6B7280]">
                  {bomRollup.mappedCount} mapped · {bomRollup.unmappedCount} unmapped
                </div>
                <div className="text-sm font-black text-[#000000]">
                  Estimated BOM Cost: ₹{bomRollup.totalMaterialCostInr.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {allBomParts.length === 0 ? (
              <div className="p-8 bg-white border border-[#E5DFD3] rounded-2xl text-center text-xs text-[#6B7280] space-y-2">
                <Boxes size={24} className="mx-auto text-[#6B7280]" />
                <div>Add structural parts or consumables in Step 2 (Bill of Materials) first.</div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#E5DFD3] shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-[#FAF8F5] border-b border-[#E5DFD3] text-[#6B7280] font-bold uppercase text-[10px]">
                      <th className="p-3 pl-4">Section &amp; Part</th>
                      <th className="p-3">Raw Material from Inventory</th>
                      <th className="p-3">Qty / Unit</th>
                      <th className="p-3">Wastage %</th>
                      <th className="p-3">In Stock</th>
                      <th className="p-3 pr-4 text-right">Line Cost (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DFD3]/60">
                    {(
                      [
                        ...assemblyParts.map((part, idx) => ({ section: 'assembly' as const, idx, part })),
                        ...consumableParts.map((part, idx) => ({ section: 'consumables' as const, idx, part })),
                      ] as const
                    ).map(({ section, idx, part }) => {
                      const mat = rawMaterials.find(
                        (m) => m.id === part.materialId || m.code === part.materialCode
                      );
                      const qty = Number(part.qtyPerUnit ?? 1);
                      const waste = Number(part.wastagePct ?? 0);
                      const lineCost = mat
                        ? Math.round(qty * (1 + waste / 100) * (mat.unitCostPaise / 100) * 100) / 100
                        : 0;

                      return (
                        <tr key={`${section}-${part.code}-${idx}`} className="hover:bg-[#FAF8F5]/60">
                          <td className="p-3 pl-4">
                            <div className="font-bold text-[#000000]">{part.name}</div>
                            <div className="text-[10.5px] font-mono text-[#6B7280]">
                              {part.code} · {section === 'assembly' ? 'Structural' : 'Consumable'}
                            </div>
                          </td>
                          <td className="p-3 min-w-[260px]">
                            <select
                              value={mat?.id || ''}
                              onChange={(e) => updateBomMaterialLink(section, idx, e.target.value)}
                              className="w-full h-9 px-2.5 border border-[#D8D3CB] rounded-lg text-xs bg-white"
                            >
                              <option value="">-- Select Raw Material --</option>
                              {rawMaterials.map((m) => (
                                <option key={m.id} value={m.id}>
                                  [{m.category}] {m.code} · {m.name} (₹{m.unitCostInr}/{m.uom})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                value={qty}
                                onChange={(e) => {
                                  const nextVal = Number(e.target.value || 0);
                                  const updater = (prev: StructuredBomPart[]) =>
                                    prev.map((x, i) => (i === idx ? { ...x, qtyPerUnit: nextVal } : x));
                                  if (section === 'assembly') setAssemblyParts(updater);
                                  else setConsumableParts(updater);
                                }}
                                className="w-20 h-8 px-2 border border-[#D8D3CB] rounded-lg text-xs"
                              />
                              <span className="text-[11px] text-[#6B7280]">{mat?.uom || part.uom || ''}</span>
                            </div>
                          </td>
                          <td className="p-3">
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={100}
                              value={waste}
                              onChange={(e) => {
                                const nextVal = Number(e.target.value || 0);
                                const updater = (prev: StructuredBomPart[]) =>
                                  prev.map((x, i) => (i === idx ? { ...x, wastagePct: nextVal } : x));
                                if (section === 'assembly') setAssemblyParts(updater);
                                else setConsumableParts(updater);
                              }}
                              className="w-16 h-8 px-2 border border-[#D8D3CB] rounded-lg text-xs"
                            />
                          </td>
                          <td className="p-3">
                            {!mat ? (
                              <span className="text-[11px] text-[#E74C3C] font-semibold">Unmapped</span>
                            ) : (
                              <span
                                className={`text-[11px] font-semibold ${
                                  mat.availableQty <= 0
                                    ? 'text-[#E74C3C]'
                                    : mat.availableQty <= mat.reorderLevel
                                      ? 'text-[#FF7700]'
                                      : 'text-[#27AE60]'
                                }`}
                              >
                                {mat.availableQty} {mat.uom}
                              </span>
                            )}
                          </td>
                          <td className="p-3 pr-4 text-right font-mono font-bold text-[#000000]">
                            ₹{lineCost.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: PACKING LIST */}
        {!loading && currentStep === 'packing' && (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
              <div>
                <h3 className="text-lg font-black text-[#000000] tracking-tight">4. Packing List Configuration</h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Define box divisions, packed dimensions, and weights for outbound factory logistics.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const bNum = packingBoxes.length + 1;
                  setPackingBoxes([
                    ...packingBoxes,
                    { name: `Box ${bNum}/${bNum}`, l: 1200, w: 600, h: 200, weightKg: 25 },
                  ]);
                }}
                className="px-4 py-2 bg-[#FF7700] hover:bg-[#e56a00] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus size={15} /> Add Box
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {packingBoxes.map((box, bIdx) => (
                <div key={bIdx} className="p-4 bg-white rounded-2xl border border-[#E5DFD3] shadow-xs flex flex-col gap-3">
                  <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-2">
                    <span className="font-bold text-xs text-[#000000]">{box.name}</span>
                    <button
                      type="button"
                      onClick={() => setPackingBoxes(packingBoxes.filter((_, i) => i !== bIdx))}
                      className="text-[#6B7280] hover:text-[#E74C3C] cursor-pointer p-1"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-[#6B7280] block">Box Dimensions</span>
                      <span className="font-mono font-bold text-[#000000]">
                        {box.l} × {box.w} × {box.h} mm
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#6B7280] block">Estimated Weight</span>
                      <span className="font-mono font-bold text-[#000000]">{box.weightKg} kg</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 5: COSTING (VARIANT ONLY) */}
        {!loading && currentStep === 'costing' && isVariant && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] pb-3">
              <div>
                <h3 className="text-lg font-black text-[#000000] tracking-tight">5. Variant Costing Sheet</h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Precision breakdown rolled up from mapped Raw Materials (₹{bomRollup.totalMaterialCostInr}) + Premade Processes (Labor ₹{processRollup.totalLaborCostInr}, Energy ₹{processRollup.totalEnergyCostInr}).
                </p>
              </div>
              <button
                type="button"
                onClick={applyRollupToCosting}
                className="h-9 px-3.5 rounded-xl bg-[#000000] hover:bg-[#333333] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Calculator size={14} />
                <span>Auto-Calculate from BOM &amp; Processes</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-6 bg-white rounded-2xl border border-[#E5DFD3] shadow-xs flex flex-col gap-4 text-xs">
                <div>
                  <label className="text-xs font-semibold text-[#333333] block mb-1">
                    Direct Raw Materials Cost (₹)
                  </label>
                  <input
                    type="number"
                    value={costing.materialCost}
                    onChange={(e) => setCosting({ ...costing, materialCost: Number(e.target.value) })}
                    className="w-full h-10 px-3 border border-[#D8D3CB] rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#333333] block mb-1">
                    Direct Factory Labour (₹)
                  </label>
                  <input
                    type="number"
                    value={costing.labourCost}
                    onChange={(e) => setCosting({ ...costing, labourCost: Number(e.target.value) })}
                    className="w-full h-10 px-3 border border-[#D8D3CB] rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#333333] block mb-1">
                    Energy &amp; Tooling Cost (₹)
                  </label>
                  <input
                    type="number"
                    value={costing.energyCost}
                    onChange={(e) => setCosting({ ...costing, energyCost: Number(e.target.value) })}
                    className="w-full h-10 px-3 border border-[#D8D3CB] rounded-xl font-mono font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#333333] block mb-1">Overheads (%)</label>
                    <input
                      type="number"
                      value={costing.overheadsPct}
                      onChange={(e) => setCosting({ ...costing, overheadsPct: Number(e.target.value) })}
                      className="w-full h-10 px-3 border border-[#D8D3CB] rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#333333] block mb-1">Commission (%)</label>
                    <input
                      type="number"
                      value={costing.commissionPct}
                      onChange={(e) => setCosting({ ...costing, commissionPct: Number(e.target.value) })}
                      className="w-full h-10 px-3 border border-[#D8D3CB] rounded-xl font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Financial Rollup Summary Card */}
              <div className="p-6 bg-[#000000] text-white rounded-2xl shadow-xl flex flex-col justify-between gap-6">
                <div>
                  <span className="text-[10px] font-extrabold text-[#FF7700] uppercase tracking-widest block mb-1">
                    PRODUCTION PROFITABILITY
                  </span>
                  <div className="text-2xl font-black text-white">
                    ₹{Number(entity?.baseSellingRate || 0).toLocaleString('en-IN')}
                  </div>
                  <span className="text-[11px] text-gray-400">Current Base Selling Rate</span>
                </div>

                <div className="p-4 bg-white/10 rounded-xl border border-white/10 flex flex-col gap-2 text-xs">
                  <div className="flex justify-between text-gray-300">
                    <span>Direct Prime Cost:</span>
                    <span className="font-mono font-bold text-white">₹{liveCostSummary.primeCost}</span>
                  </div>
                  <div className="flex justify-between text-gray-300">
                    <span>Factory Overheads ({costing.overheadsPct}%):</span>
                    <span className="font-mono text-white">₹{liveCostSummary.overheadsCost}</span>
                  </div>
                  <div className="flex justify-between text-gray-300">
                    <span>Commission ({costing.commissionPct}%):</span>
                    <span className="font-mono text-white">₹{liveCostSummary.commissionCost}</span>
                  </div>
                  <div className="flex justify-between text-white border-t border-white/15 pt-2 font-bold">
                    <span>Total Landed Cost:</span>
                    <span className="font-mono">₹{liveCostSummary.totalCost.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div>
                  <span className="text-xs text-gray-400 block mb-1">Gross Margin Target:</span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-3xl font-black ${
                        liveCostSummary.marginPct >= 15 ? 'text-[#27AE60]' : 'text-[#FF7700]'
                      }`}
                    >
                      {liveCostSummary.marginPct}%
                    </span>
                    <span className="text-[11px] text-gray-400">Net Margin</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
