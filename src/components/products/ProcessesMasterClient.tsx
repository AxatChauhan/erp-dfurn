'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import { Clock, Edit2, Plus, Search, Trash2, Workflow, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  BlockingSaveOverlay,
  D2cAdminHeader,
  StatusBadge,
} from '@/components/d2c-admin/AdminUIPrimitives';

interface DepartmentRef {
  id: string;
  name: string;
  code: string | null;
}

interface ProcessRow {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  department: DepartmentRef;
  categoryTag: string;
  defaultMinutes: number;
  laborCostInr: number;
  energyCostInr: number;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

const PROCESS_TAGS = ['Cutting', 'Joinery', 'Edge Banding', 'Lamination', 'Metalwork', 'Finishing', 'Upholstery', 'Assembly', 'QC', 'Packaging'];

export default function ProcessesMasterClient({
  initialProcesses,
  departments,
  canEdit,
}: {
  initialProcesses: ProcessRow[];
  departments: DepartmentRef[];
  canEdit: boolean;
}) {
  const [processes, setProcesses] = useState<ProcessRow[]>(initialProcesses);
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProcessRow | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState(departments[0]?.id || '');
  const [categoryTag, setCategoryTag] = useState('Cutting');
  const [defaultMinutes, setDefaultMinutes] = useState('30');
  const [laborCostInr, setLaborCostInr] = useState('200');
  const [energyCostInr, setEnergyCostInr] = useState('40');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('100');

  const reload = async () => {
    const res = await fetch('/api/products/processes', { cache: 'no-store' });
    const data = await res.json();
    if (data.ok) setProcesses(data.processes);
  };

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setDepartmentId(departments[0]?.id || '');
    setCategoryTag('Cutting');
    setDefaultMinutes('30');
    setLaborCostInr('200');
    setEnergyCostInr('40');
    setDescription('');
    setSortOrder(String((processes.length + 1) * 10));
    setModalOpen(true);
  };

  const openEdit = (p: ProcessRow) => {
    setEditing(p);
    setCode(p.code);
    setName(p.name);
    setDepartmentId(p.departmentId);
    setCategoryTag(p.categoryTag);
    setDefaultMinutes(String(p.defaultMinutes));
    setLaborCostInr(String(p.laborCostInr));
    setEnergyCostInr(String(p.energyCostInr));
    setDescription(p.description || '');
    setSortOrder(String(p.sortOrder));
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return processes.filter((p) => {
      if (deptFilter !== 'ALL' && p.departmentId !== deptFilter) return false;
      if (
        q &&
        !`${p.code} ${p.name} ${p.categoryTag} ${p.department?.name || ''}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [processes, deptFilter, deferredSearch]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        code: code.trim(),
        name: name.trim(),
        departmentId,
        categoryTag,
        defaultMinutes: Number(defaultMinutes || 0),
        laborCostInr: Number(laborCostInr || 0),
        energyCostInr: Number(energyCostInr || 0),
        description: description.trim(),
        sortOrder: Number(sortOrder || 100),
      };
      const res = editing
        ? await fetch(`/api/products/processes/${editing.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await fetch('/api/products/processes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error || 'Could not save process.');
        return;
      }
      setModalOpen(false);
      toast.success(editing ? `Updated ${data.process.name}` : `Created ${data.process.name}`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: ProcessRow) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/products/processes/${p.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !p.isActive }),
      });
      if (res.ok) {
        toast.success(p.isActive ? `Archived ${p.name}` : `Activated ${p.name}`);
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteProcess = async (p: ProcessRow) => {
    if (!window.confirm(`Delete premade process "${p.name}"? Existing product charts keep their snapshot.`)) {
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/products/processes/${p.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success(`Deleted ${p.name}`);
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Manufacturing Processes Library"
        subtitle="Premade factory operations grouped by department with standard cycle time, labor, and energy costs for product making."
        infoText="Operations saved here appear in Master Product creation and Product Configuration Step 1 (Process Chart) so staff pick premade steps instead of typing manually."
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={openCreate}
              className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              <span>Add Process</span>
            </button>
          ) : null
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Premade Processes</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">{processes.length}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Active Operations</div>
          <div className="text-[22px] font-bold text-[#27AE60] mt-1">
            {processes.filter((p) => p.isActive).length}
          </div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Shop Departments</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">{departments.length}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4">
          <div className="text-[11.5px] font-semibold text-[#6B7280] uppercase">Avg Op Cost</div>
          <div className="text-[22px] font-bold text-[#000000] mt-1">
            ₹
            {processes.length
              ? Math.round(
                  processes.reduce((s, p) => s + p.laborCostInr + p.energyCostInr, 0) / processes.length
                ).toLocaleString('en-IN')
              : '0'}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDeptFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer ${
              deptFilter === 'ALL'
                ? 'bg-[#000000] text-white border-[#000000]'
                : 'bg-white text-[#333333] border-[#D8D3CB]'
            }`}
          >
            All Departments ({processes.length})
          </button>
          {departments.map((d) => {
            const count = processes.filter((p) => p.departmentId === d.id).length;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDeptFilter(d.id)}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer ${
                  deptFilter === d.id
                    ? 'bg-[#000000] text-white border-[#000000]'
                    : 'bg-white text-[#333333] border-[#D8D3CB]'
                }`}
              >
                {d.name} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search process code or name..."
            className="h-9 pl-8 pr-3 rounded-lg border border-[#D8D3CB] bg-white text-[12.5px] w-64"
          />
        </div>
      </div>

      {/* Floating Island Table */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E5DFD3] rounded-xl p-10 text-center text-[13px] text-[#6B7280]">
            No manufacturing processes match your filter.
          </div>
        ) : (
          filtered.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-[#E5DFD3] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 hover:border-[#000000] transition-colors"
            >
              <div className="flex items-start gap-3 min-w-[260px] flex-1">
                <div className="w-10 h-10 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3] flex items-center justify-center shrink-0">
                  <Workflow size={17} className="text-[#000000]" />
                </div>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#FAF8F5] border border-[#E5DFD3] text-[#333333]">
                      {p.code}
                    </span>
                    <span className="text-[14px] font-bold text-[#000000]">{p.name}</span>
                    <StatusBadge
                      tone={p.isActive ? 'green' : 'neutral'}
                      label={p.isActive ? 'Active' : 'Archived'}
                    />
                  </div>
                  <div className="text-[12px] text-[#6B7280]">
                    {p.department?.name} · {p.categoryTag}
                    {p.description ? ` · ${p.description}` : ''}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-[12.5px]">
                <div className="text-right">
                  <div className="text-[10.5px] text-[#6B7280] uppercase">Cycle Time</div>
                  <div className="font-semibold text-[#000000] inline-flex items-center gap-1">
                    <Clock size={12} />
                    <span>{p.defaultMinutes} mins</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10.5px] text-[#6B7280] uppercase">Labor Cost</div>
                  <div className="font-bold text-[#000000]">₹{p.laborCostInr.toLocaleString('en-IN')}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10.5px] text-[#6B7280] uppercase">Energy / Tooling</div>
                  <div className="font-bold text-[#000000]">₹{p.energyCostInr.toLocaleString('en-IN')}</div>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="h-8 px-2.5 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 size={12} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(p)}
                      className="h-8 px-2.5 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[12px] font-semibold cursor-pointer"
                    >
                      {p.isActive ? 'Archive' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProcess(p)}
                      className="h-8 w-8 rounded-lg border border-[#E5DFD3] text-[#E74C3C] hover:bg-[#FEECEC] inline-flex items-center justify-center cursor-pointer"
                      title="Delete process"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white border border-[#E5DFD3] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
              <h2 className="text-[16px] font-bold text-[#000000]">
                {editing ? `Edit Process · ${editing.code}` : 'New Premade Process'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#6B7280] hover:text-[#000000] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">Process Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. CNC Profile Routing"
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">Process Code</label>
                <input
                  type="text"
                  value={code}
                  disabled={Boolean(editing)}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Auto if blank (e.g. PRC-CARP-04)"
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px] disabled:bg-[#FAF8F5]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">Department *</label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px] bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">Category Tag</label>
                <select
                  value={categoryTag}
                  onChange={(e) => setCategoryTag(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px] bg-white"
                >
                  {PROCESS_TAGS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">Default Minutes</label>
                <input
                  type="number"
                  min={0}
                  value={defaultMinutes}
                  onChange={(e) => setDefaultMinutes(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">Labor Cost (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={laborCostInr}
                  onChange={(e) => setLaborCostInr(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">Energy &amp; Tooling (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={energyCostInr}
                  onChange={(e) => setEnergyCostInr(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">Sort Order</label>
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Shop-floor instructions or tooling requirements..."
                className="w-full p-2.5 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold cursor-pointer"
              >
                {editing ? 'Update Process' : 'Create Process'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
