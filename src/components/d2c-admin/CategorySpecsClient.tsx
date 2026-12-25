'use client';

import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { BlockingSaveOverlay, D2cAdminHeader, PillToggle } from './AdminUIPrimitives';

interface SpecParam {
  name: string;
  kind: 'custom' | 'fixed';
  source?: 'values' | 'catalogue';
  value?: string;
  values?: string[];
}

export default function CategorySpecsClient({
  category,
  canEdit,
}: {
  category: {
    id: string;
    slug: string;
    name: string;
    hsnCode: string;
    space: { name: string };
    masterSpecsJson: unknown;
  };
  canEdit: boolean;
}) {
  const [hsnCode, setHsnCode] = useState(category.hsnCode);
  const [params, setParams] = useState<SpecParam[]>(
    Array.isArray(category.masterSpecsJson) ? (category.masterSpecsJson as SpecParam[]) : []
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'category',
          id: category.id,
          hsnCode: hsnCode.trim(),
          masterSpecsJson: params,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not save Master Specs.');
        return;
      }
      toast.success('Master specifications saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title={`${category.name} · Master Specifications`}
        subtitle={`${category.space.name} · Controls inherited specification rows and HSN code`}
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={save}
              className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold cursor-pointer"
            >
              Save Master Specs
            </button>
          ) : null
        }
      />

      <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
        <div className="max-w-xs">
          <label className="block text-[12px] font-semibold text-[#333333] mb-1">Category HSN Code</label>
          <input
            type="text"
            value={hsnCode}
            onChange={(e) => setHsnCode(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#E5DFD3]">
          <h2 className="text-[14px] font-bold text-[#000000]">Specification Rows ({params.length})</h2>
          {canEdit && (
            <button
              type="button"
              onClick={() =>
                setParams((prev) => [...prev, { name: 'Frame Material', kind: 'fixed', source: 'values', value: '' }])
              }
              className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} />
              <span>Add Row</span>
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {params.map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2.5 items-center bg-[#FAF8F5] p-3 rounded-lg">
              <input
                className="col-span-4 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[13px]"
                value={row.name}
                placeholder="Spec Name"
                onChange={(e) =>
                  setParams((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                }
              />
              <div className="col-span-3">
                <PillToggle
                  options={[
                    { value: 'fixed', label: 'Fixed' },
                    { value: 'custom', label: 'Custom' },
                  ]}
                  value={row.kind}
                  onChange={(k) =>
                    setParams((prev) => prev.map((x, i) => (i === idx ? { ...x, kind: k } : x)))
                  }
                />
              </div>
              <input
                className="col-span-4 h-9 px-2.5 rounded border border-[#D8D3CB] bg-white text-[13px]"
                value={row.value || (row.values || []).join(', ')}
                placeholder={row.kind === 'fixed' ? 'Default value' : 'Comma-separated options'}
                onChange={(e) =>
                  setParams((prev) =>
                    prev.map((x, i) =>
                      i === idx
                        ? row.kind === 'fixed'
                          ? { ...x, value: e.target.value }
                          : {
                              ...x,
                              values: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            }
                        : x
                    )
                  )
                }
              />
              <button
                type="button"
                onClick={() => setParams((prev) => prev.filter((_, i) => i !== idx))}
                className="col-span-1 h-9 flex items-center justify-center text-[#E74C3C] cursor-pointer"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
