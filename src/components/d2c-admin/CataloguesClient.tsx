'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit2, Eye, EyeOff, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  BlockingSaveOverlay,
  D2cAdminHeader,
  PillToggle,
  StatusBadge,
} from './AdminUIPrimitives';

const MATERIAL_GROUPS = [
  { id: 'all', label: 'All Catalogues' },
  { id: 'indoor', label: 'Indoor Fabric' },
  { id: 'outdoor', label: 'Outdoor Fabric' },
  { id: 'rope', label: 'Outdoor Rope' },
  { id: 'powder', label: 'Powder Coat' },
  { id: 'wood', label: 'Wood & Laminates' },
] as const;

function matchesGroup(book: any, groupId: string): boolean {
  if (groupId === 'all') return true;
  const fam = `${book.materialFamily || ''} ${book.cardCategory || ''} ${book.name || ''}`.toLowerCase();
  if (groupId === 'outdoor') return Boolean(book.outdoorSafe) && !fam.includes('rope');
  if (groupId === 'rope') return fam.includes('rope') || fam.includes('wicker');
  if (groupId === 'powder') return book.cardCategory === 'powder-coat' || fam.includes('powder');
  if (groupId === 'wood') return fam.includes('wood') || fam.includes('laminate') || fam.includes('hdhmr');
  return book.cardCategory === 'fabric' && !book.outdoorSafe && !fam.includes('rope');
}

export default function CataloguesClient({
  initialBooks,
  usageByShade,
  canEdit,
}: {
  initialBooks: any[];
  usageByShade: Record<string, string[]>;
  canEdit: boolean;
}) {
  const [books, setBooks] = useState(initialBooks);
  const [group, setGroup] = useState<string>('all');
  const [selectedBookId, setSelectedBookId] = useState<string>(initialBooks[0]?.id || '');
  const [tierEdit, setTierEdit] = useState('');
  const [surchargeEdit, setSurchargeEdit] = useState('');
  const [b2bEdit, setB2bEdit] = useState('');
  const [mrpEdit, setMrpEdit] = useState('');
  const [saving, setSaving] = useState(false);

  const [renamingCode, setRenamingCode] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [newShadeName, setNewShadeName] = useState('');
  const [newShadeHex, setNewShadeHex] = useState('#7c6e5d');
  const [newShadeTwoTone, setNewShadeTwoTone] = useState(false);

  const filteredBooks = useMemo(
    () => books.filter((b) => matchesGroup(b, group)),
    [books, group]
  );

  const activeBook = useMemo(
    () => filteredBooks.find((b) => b.id === selectedBookId) ?? filteredBooks[0] ?? null,
    [filteredBooks, selectedBookId]
  );

  const selectBook = (b: any) => {
    setSelectedBookId(b.id);
    setTierEdit(b.tier);
    setSurchargeEdit(String(Math.round((b.tierSurchargePaise || 0) / 100)));
    setB2bEdit(String(b.b2bRateInr ?? 0));
    setMrpEdit(String(b.mrpRateInr ?? 0));
    setRenamingCode(null);
  };

  const toggleShade = async (code: string, nextHidden: boolean) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/catalogues', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'shade', code, isHidden: nextHidden }),
      });
      if (!res.ok) {
        toast.error('Could not update shade.');
        return;
      }
      setBooks((prev) =>
        prev.map((b) => ({
          ...b,
          shades: b.shades.map((s: any) => (s.code === code ? { ...s, isHidden: nextHidden } : s)),
        }))
      );
      toast.success(nextHidden ? `Hidden ${code}` : `Shown ${code}`);
    } finally {
      setSaving(false);
    }
  };

  const submitRenameShade = async (code: string) => {
    if (!renameValue.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/catalogues', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'shade', code, name: renameValue.trim() }),
      });
      if (!res.ok) {
        toast.error('Could not rename shade.');
        return;
      }
      setBooks((prev) =>
        prev.map((b) => ({
          ...b,
          shades: b.shades.map((s: any) => (s.code === code ? { ...s, name: renameValue.trim() } : s)),
        }))
      );
      setRenamingCode(null);
      toast.success(`Renamed ${code}`);
    } finally {
      setSaving(false);
    }
  };

  const submitAddShade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBook || !newShadeName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/catalogues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fabricBookId: activeBook.id,
          name: newShadeName.trim(),
          hex: newShadeHex,
          isTwoTone: newShadeTwoTone,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast.error(data.error || 'Could not add shade.');
        return;
      }
      setBooks((prev) =>
        prev.map((b) =>
          b.id === activeBook.id ? { ...b, shades: [...b.shades, data.shade] } : b
        )
      );
      setAddOpen(false);
      setNewShadeName('');
      toast.success(`Added shade ${data.shade.code}`);
    } finally {
      setSaving(false);
    }
  };

  const saveBookRates = async (toggleApproved?: boolean) => {
    if (!activeBook) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/catalogues', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'book',
          id: activeBook.id,
          tier: tierEdit || activeBook.tier,
          tierSurchargeInr: surchargeEdit !== '' ? Number(surchargeEdit) : Math.round(activeBook.tierSurchargePaise / 100),
          b2bRateInr: b2bEdit !== '' ? Number(b2bEdit) : activeBook.b2bRateInr,
          mrpRateInr: mrpEdit !== '' ? Number(mrpEdit) : activeBook.mrpRateInr,
          ...(toggleApproved !== undefined ? { isActive: toggleApproved } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not update fabric book.');
        return;
      }
      setBooks((prev) => prev.map((b) => (b.id === activeBook.id ? { ...b, ...data.book } : b)));
      toast.success(`Updated ${activeBook.code}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Master Fabric & Finish Books"
        subtitle="Immutable shade codes shared across D2C & ERP. Add new shades, rename labels, toggle visibility, and approve catalogues."
        infoText="Shade codes (e.g. NOVEL-07) are permanent. Hiding a shade removes it from new buyers while preserving old orders."
      />

      {/* Material Family Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {MATERIAL_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setGroup(g.id)}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer ${
              group === g.id
                ? 'bg-[#000000] text-white border-[#000000]'
                : 'bg-white text-[#333333] border-[#D8D3CB]'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-3 bg-white border border-[#E5DFD3] rounded-xl p-3 space-y-1 h-fit">
          {filteredBooks.length === 0 ? (
            <div className="p-4 text-[12px] text-[#6B7280]">No catalogues in this material family yet.</div>
          ) : (
            filteredBooks.map((b) => {
              const active = activeBook?.id === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => selectBook(b)}
                  className={`w-full px-3 py-2.5 rounded-lg text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active ? 'bg-[#000000] text-white' : 'hover:bg-[#FAF8F5] text-[#333333]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold truncate">{b.name}</div>
                    <div className={`text-[11px] ${active ? 'text-white/75' : 'text-[#6B7280]'}`}>
                      {b.code} · {b.tier} · ₹{b.b2bRateInr}/m
                    </div>
                  </div>
                  <span className="text-[11.5px] font-semibold shrink-0">{b.shades.length}</span>
                </button>
              );
            })
          )}
        </aside>

        {activeBook && (
          <section className="lg:col-span-9 space-y-4">
            <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[18px] font-bold text-[#000000]">
                      {activeBook.name} ({activeBook.code})
                    </h2>
                    <StatusBadge
                      tone={activeBook.isActive ? 'green' : 'neutral'}
                      label={activeBook.isActive ? 'Approved for Products' : 'Disabled'}
                    />
                  </div>
                  <p className="text-[12px] text-[#6B7280]">
                    {activeBook.materialFamily} · Supplier: {activeBook.supplierName || 'Internal'} · B2B ₹{activeBook.b2bRateInr}/m · MRP ₹{activeBook.mrpRateInr}/m
                    {activeBook.composition ? ` · ${activeBook.composition}` : ''}
                    {activeBook.martindale ? ` · ${activeBook.martindale}` : ''}
                  </p>
                  {activeBook.careNote && (
                    <p className="text-[11.5px] text-[#6B7280]">Care: {activeBook.careNote}</p>
                  )}
                </div>

                {canEdit && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => saveBookRates(!activeBook.isActive)}
                      className="h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 size={13} />
                      <span>{activeBook.isActive ? 'Disable Book' : 'Approve Book'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddOpen(true)}
                      className="h-9 px-3.5 rounded-lg bg-[#000000] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Add Shade</span>
                    </button>
                  </div>
                )}
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-[#E5DFD3]">
                  <div>
                    <span className="block text-[11px] font-semibold text-[#333333] mb-1">Book Tier</span>
                    <PillToggle
                      options={[
                        { value: 'Standard', label: 'Standard' },
                        { value: 'Premium', label: 'Premium' },
                        { value: 'Ultra Premium', label: 'Ultra Premium' },
                      ]}
                      value={tierEdit || activeBook.tier}
                      onChange={setTierEdit}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#333333] mb-1">
                      B2B Rate (₹/m)
                    </label>
                    <input
                      type="number"
                      value={b2bEdit !== '' ? b2bEdit : String(activeBook.b2bRateInr ?? 0)}
                      onChange={(e) => setB2bEdit(e.target.value)}
                      className="w-24 h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#333333] mb-1">
                      MRP (₹/m)
                    </label>
                    <input
                      type="number"
                      value={mrpEdit !== '' ? mrpEdit : String(activeBook.mrpRateInr ?? 0)}
                      onChange={(e) => setMrpEdit(e.target.value)}
                      className="w-24 h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#333333] mb-1">
                      Tier Surcharge (₹)
                    </label>
                    <input
                      type="number"
                      value={surchargeEdit !== '' ? surchargeEdit : String(Math.round((activeBook.tierSurchargePaise || 0) / 100))}
                      onChange={(e) => setSurchargeEdit(e.target.value)}
                      className="w-24 h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => saveBookRates()}
                    className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12.5px] font-semibold cursor-pointer"
                  >
                    Save Book
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {activeBook.shades.map((sh: any) => {
                const usedIn = usageByShade[sh.code] || [];
                const isRenaming = renamingCode === sh.code;
                return (
                  <div
                    key={sh.code}
                    className={`bg-white border border-[#E5DFD3] rounded-xl p-3 space-y-2 ${
                      sh.isHidden ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-9 h-9 rounded-lg border border-black/15 shrink-0 bg-cover bg-center"
                        style={{
                          backgroundColor: sh.hex,
                          ...(sh.swatchImageUrl ? { backgroundImage: `url(${sh.swatchImageUrl})` } : {}),
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        {isRenaming ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              className="w-full h-7 px-1.5 rounded border border-[#D8D3CB] text-[12px]"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => submitRenameShade(sh.code)}
                              className="text-[11px] font-bold text-[#27AE60] cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <div className="text-[13px] font-bold text-[#000000] truncate">{sh.name}</div>
                        )}
                        <div className="text-[11px] text-[#6B7280]">{sh.code}</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1 gap-1">
                      <StatusBadge
                        tone={sh.isHidden ? 'red' : 'green'}
                        label={usedIn.length ? `Used in ${usedIn.length}` : sh.isHidden ? 'Hidden' : 'Visible'}
                      />
                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingCode(sh.code);
                              setRenameValue(sh.name);
                            }}
                            className="h-7 w-7 rounded-lg border border-[#D8D3CB] hover:border-[#000000] inline-flex items-center justify-center cursor-pointer"
                            title="Rename shade"
                          >
                            <Edit2 size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleShade(sh.code, !sh.isHidden)}
                            className="h-7 px-2 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {sh.isHidden ? <Eye size={11} /> : <EyeOff size={11} />}
                            <span>{sh.isHidden ? 'Show' : 'Hide'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Add Shade Modal */}
      {addOpen && activeBook && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitAddShade}
            className="bg-white border border-[#E5DFD3] rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-3">
              <h3 className="text-[15px] font-bold text-[#000000]">Add Shade to {activeBook.code}</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1 text-[#6B7280] hover:text-[#000000] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#333333] mb-1">Shade Name *</label>
              <input
                type="text"
                required
                value={newShadeName}
                onChange={(e) => setNewShadeName(e.target.value)}
                placeholder="e.g. Warm Sandstone"
                className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
              <p className="text-[11px] text-[#6B7280] mt-1">Shade code is generated sequentially automatically.</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="block text-[12px] font-semibold text-[#333333] mb-1">Hex Colour</label>
                <input
                  type="text"
                  value={newShadeHex}
                  onChange={(e) => setNewShadeHex(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px] font-mono"
                />
              </div>
              <input
                type="color"
                value={newShadeHex}
                onChange={(e) => setNewShadeHex(e.target.value)}
                className="w-10 h-9 rounded border border-[#D8D3CB] mt-5 cursor-pointer"
              />
            </div>
            <label className="flex items-center gap-2 text-[12.5px] text-[#333333] cursor-pointer">
              <input
                type="checkbox"
                checked={newShadeTwoTone}
                onChange={(e) => setNewShadeTwoTone(e.target.checked)}
              />
              <span>Two-tone print / texture</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] text-[12.5px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[12.5px] font-semibold cursor-pointer"
              >
                Add Shade
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
