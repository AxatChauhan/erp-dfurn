'use client';

import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  BlockingSaveOverlay,
  D2cAdminHeader,
  PillToggle,
  StatusBadge,
  formatRupeesFromPaise,
} from './AdminUIPrimitives';

interface SetPieceInput {
  slug: string;
  qty: number;
}

export default function SetsClient({
  initialSets,
  products,
  spaces,
  canEdit,
}: {
  initialSets: any[];
  products: Array<{ slug: string; name: string }>;
  spaces: Array<{ slug: string; title: string }>;
  canEdit: boolean;
}) {
  const [sets, setSets] = useState(initialSets);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [about, setAbout] = useState('');
  const [categorySlug, setCategorySlug] = useState(spaces[0]?.slug || 'living');
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>('percent');
  const [discountVal, setDiscountVal] = useState('5');
  const [pieces, setPieces] = useState<SetPieceInput[]>([
    { slug: products[0]?.slug || '', qty: 1 },
    { slug: products[1]?.slug || products[0]?.slug || '', qty: 1 },
  ]);

  const reload = async () => {
    const res = await fetch('/api/d2c-admin/sets');
    const data = await res.json();
    if (data.ok) {
      setSets(data.sets);
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setName('');
    setTagline('');
    setAbout('');
    setCategorySlug(spaces[0]?.slug || 'living');
    setDiscountType('percent');
    setDiscountVal('5');
    setPieces([
      { slug: products[0]?.slug || '', qty: 1 },
      { slug: products[1]?.slug || products[0]?.slug || '', qty: 1 },
    ]);
    setModalOpen(true);
  };

  const openEditModal = (s: any) => {
    setEditingId(s.id);
    setName(s.name || '');
    setTagline(s.tagline || '');
    setAbout(s.about || '');
    setCategorySlug(s.categorySlug || 'living');
    const dType = s.discountType === 'flat' ? 'flat' : 'percent';
    setDiscountType(dType);
    setDiscountVal(
      dType === 'flat'
        ? String(Math.round((s.discountOffPaise || 0) / 100))
        : String(s.discountPct || 5)
    );
    const existingPieces: SetPieceInput[] = Array.isArray(s.piecesJson)
      ? s.piecesJson.map((p: any) => ({
          slug: String(p.slug || products[0]?.slug || ''),
          qty: Math.max(1, Number(p.qty || p.quantity || 1)),
        }))
      : [];
    setPieces(
      existingPieces.length >= 2
        ? existingPieces
        : [
            { slug: products[0]?.slug || '', qty: 1 },
            { slug: products[1]?.slug || products[0]?.slug || '', qty: 1 },
          ]
    );
    setModalOpen(true);
  };

  const saveSet = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        name,
        tagline,
        about,
        categorySlug,
        discountType,
        discountPct: discountType === 'percent' ? Number(discountVal) : undefined,
        discountOffInr: discountType === 'flat' ? Number(discountVal) : undefined,
        pieces,
      };
      const res = await fetch('/api/d2c-admin/sets', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not save room set.');
        return;
      }
      setModalOpen(false);
      toast.success(editingId ? `Updated ${data.set.name}.` : `Created ${data.set.name}.`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (id: string, active: boolean) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/sets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, active }),
      });
      if (res.ok) {
        toast.success(active ? 'Room set is now live.' : 'Room set turned off.');
        await reload();
      } else {
        toast.error('Could not update room set.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Curated Room Sets"
        subtitle="Bundle 2 to 6 furniture pieces into one room package with automatic savings on /showcase/sets."
        actions={
          canEdit ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[40px] px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              <span>New Room Set</span>
            </button>
          ) : null
        }
      />

      <div
        role="region"
        aria-label="Room sets list"
        tabIndex={0}
        className="bg-white border border-[#E5DFD3] rounded-xl overflow-x-auto"
      >
        <table className="w-full min-w-[680px] text-left text-[13px]">
          <thead>
            <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
              <th className="py-3 px-4">Set Name</th>
              <th className="py-3 px-4">Room</th>
              <th className="py-3 px-4">Included Pieces</th>
              <th className="py-3 px-4">Savings</th>
              <th className="py-3 px-4">Status</th>
              {canEdit && <th className="py-3 px-4 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE4]">
            {sets.map((s) => (
              <tr key={s.id}>
                <td className="py-3 px-4">
                  <div className="font-bold text-[#000000]">{s.name}</div>
                  <div className="text-[11.5px] text-[#6B7280]">/showcase/sets/{s.slug}</div>
                </td>
                <td className="py-3 px-4 capitalize text-[#4B5563]">{s.categorySlug}</td>
                <td className="py-3 px-4 text-[12px] text-[#333333]">
                  {Array.isArray(s.piecesJson)
                    ? s.piecesJson.map((p: any) => `${p.qty || p.quantity || 1}x ${p.slug}`).join(' · ')
                    : '–'}
                </td>
                <td className="py-3 px-4">
                  {s.discountType === 'percent'
                    ? `${s.discountPct}% off`
                    : `${formatRupeesFromPaise(s.discountOffPaise)} off`}
                </td>
                <td className="py-3 px-4">
                  <StatusBadge tone={s.active ? 'green' : 'neutral'} label={s.active ? 'Live' : 'Off'} />
                </td>
                {canEdit && (
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        className="min-h-[36px] px-3 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[12px] font-semibold cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleActive(s.id, !s.active)}
                        className="min-h-[36px] px-3 rounded-lg border border-[#D8D3CB] hover:border-[#000000] text-[12px] font-semibold cursor-pointer"
                      >
                        {s.active ? 'Turn Off' : 'Turn On'}
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {sets.length === 0 && (
              <tr>
                <td colSpan={canEdit ? 6 : 5} className="py-8 px-4 text-center text-[#6B7280]">
                  No room sets created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={saveSet}
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 space-y-4"
          >
            <h2 className="text-[17px] font-bold text-[#000000]">
              {editingId ? 'Edit Room Set' : 'New Room Set (2 to 6 Pieces)'}
            </h2>
            <input
              placeholder="Set Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              required
            />
            <input
              placeholder="Short Tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">Room</label>
                <select
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                >
                  {spaces.map((sp) => (
                    <option key={sp.slug} value={sp.slug}>
                      {sp.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#6B7280] mb-1">Discount</label>
                <input
                  type="number"
                  placeholder={discountType === 'percent' ? 'Percent %' : 'Flat ₹ Off'}
                  value={discountVal}
                  onChange={(e) => setDiscountVal(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                  required
                />
              </div>
            </div>
            <PillToggle
              options={[
                { value: 'percent', label: '% Off Set' },
                { value: 'flat', label: 'Flat ₹ Off' },
              ]}
              value={discountType}
              onChange={setDiscountType}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#000000]">
                  Furniture Pieces ({pieces.length}/6)
                </span>
                {pieces.length < 6 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPieces((prev) => [...prev, { slug: products[0]?.slug || '', qty: 1 }])
                    }
                    className="text-[12px] font-semibold text-[#FF7700] cursor-pointer"
                  >
                    + Add Piece
                  </button>
                )}
              </div>
              {pieces.map((piece, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={piece.slug}
                    onChange={(e) =>
                      setPieces((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, slug: e.target.value } : x))
                      )
                    }
                    className="flex-1 h-11 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                  >
                    {products.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={piece.qty}
                    onChange={(e) =>
                      setPieces((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, qty: Math.max(1, Number(e.target.value || 1)) } : x
                        )
                      )
                    }
                    className="w-16 h-11 px-2 rounded-lg border border-[#D8D3CB] text-[13px] text-center"
                  />
                  {pieces.length > 2 && (
                    <button
                      type="button"
                      aria-label="Remove piece"
                      onClick={() => setPieces((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-[#6B7280] hover:text-[#E74C3C] cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <textarea
              rows={2}
              placeholder="Short description for shoppers (optional)"
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              className="w-full p-3 rounded-lg border border-[#D8D3CB] text-[13px]"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer"
              >
                {editingId ? 'Save Changes' : 'Create Set'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
