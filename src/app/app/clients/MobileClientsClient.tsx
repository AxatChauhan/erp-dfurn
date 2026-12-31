'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import { Loader2, MessageCircle, Pencil, Phone, Plus, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';

export default function MobileClientsClient({
  initialClients,
  canEdit,
  isSuperAdmin,
}: {
  initialClients: any[];
  canEdit: boolean;
  isSuperAdmin: boolean;
}) {
  const [clients, setClients] = useState(initialClients);
  const [modeFilter, setModeFilter] = useState('All');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selected, setSelected] = useState<any | null>(null);
  const [editClient, setEditClient] = useState<any | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [businessMode, setBusinessMode] = useState<'B2B' | 'B2B2C' | 'B2C'>('B2B');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Gujarat');
  const [pincode, setPincode] = useState('');
  const [taxId, setTaxId] = useState('');

  const reload = async () => {
    const res = await fetch('/api/clients?limit=150', { cache: 'no-store' });
    const d = await res.json();
    if (Array.isArray(d?.clients)) setClients(d.clients);
  };

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return clients.filter((c) => {
      if (modeFilter !== 'All' && c.businessMode !== modeFilter) return false;
      if (q && !`${c.name} ${c.clientCode} ${c.taxId || ''} ${(c.phones || []).join(' ')}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [clients, modeFilter, deferredSearch]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const clientType = businessMode === 'B2C' ? 'Individual' : 'Business';
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientType,
          businessMode,
          name: name.trim(),
          companyName: clientType === 'Business' ? name.trim() : undefined,
          phones: phone.trim() ? [phone.trim()] : [],
          countryIso2: 'IN',
          country: 'India',
          taxId: taxId.trim() || undefined,
          addresses: [
            {
              addressLine1: city || 'India',
              city: city || 'Ahmedabad',
              state: state || 'Gujarat',
              pincode: pincode || '380015',
              country: 'India',
              isBilling: true,
            },
          ],
        }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not create client.');
      else {
        toast.success(`Created ${d.clientCode || d.code || 'Client'}`);
        setCreateOpen(false);
        setName('');
        setPhone('');
        setTaxId('');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editClient) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/clients/${editClient.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editClient.name,
          contactPerson: editClient.contactPerson,
          phones: editClient.phoneText ? [editClient.phoneText] : editClient.phones || [],
          taxId: editClient.taxId || null,
          businessMode: editClient.businessMode,
        }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not update client.');
      else {
        toast.success('Client updated.');
        setEditClient(null);
        setSelected(null);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (c: any) => {
    if (!window.confirm(`Delete client ${c.name}?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/clients/${c.id}`, { method: 'DELETE' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) toast.error(d.error || 'Cannot delete client with linked transactions.');
      else {
        toast.success('Client removed.');
        setSelected(null);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {busy && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center text-white">
          <Loader2 className="w-7 h-7 animate-spin text-[#FF7700]" />
        </div>
      )}

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client, code, phone, GSTIN..."
            className="w-full pl-9 pr-4 py-2.5 bg-white rounded-2xl border border-gray-200 text-xs"
          />
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-10 px-3.5 rounded-2xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New
          </button>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {['All', 'B2B', 'B2B2C', 'B2C'].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setModeFilter(m)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              modeFilter === m ? 'bg-black text-white' : 'bg-white text-gray-600 border border-gray-200'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtered.map((c) => {
          const phoneVal = Array.isArray(c.phones) && c.phones[0] ? String(c.phones[0]) : '';
          return (
            <div
              key={c.id}
              onClick={() => setSelected(c)}
              className="bg-white rounded-2xl p-4 border border-gray-200 shadow-2xs space-y-1 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-black">{c.name}</div>
                  <div className="text-[11px] font-mono text-gray-500">
                    {c.clientCode} · {c.businessMode} {c.taxId ? `· ${c.taxId}` : ''}
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-gray-500">
                  {c._count?.enquiries || 0} enq · {c._count?.quotations || 0} qt
                </span>
              </div>
              {phoneVal && <div className="text-xs text-gray-600">{phoneVal}</div>}
            </div>
          );
        })}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setSelected(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-start justify-between border-b border-gray-100 pb-2">
              <div>
                <h3 className="text-base font-bold text-black">{selected.name}</h3>
                <div className="text-[11px] font-mono text-gray-500">{selected.clientCode} · {selected.businessMode}</div>
              </div>
              <button type="button" onClick={() => setSelected(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="text-xs space-y-1 text-gray-700">
              <div>Phones: {(selected.phones || []).join(', ') || '–'}</div>
              <div>Emails: {(selected.emails || []).join(', ') || '–'}</div>
              <div>GSTIN: {selected.taxId || '–'}</div>
              <div>History: {selected._count?.enquiries || 0} Enquiries · {selected._count?.quotations || 0} Quotes · {selected._count?.jobOrders || 0} Jobs</div>
            </div>
            <div className="flex gap-2 pt-2">
              {selected.phones?.[0] && (
                <>
                  <a href={`tel:${selected.phones[0]}`} className="flex-1 py-2.5 rounded-xl bg-gray-100 text-black text-xs font-bold inline-flex items-center justify-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> Call
                  </a>
                  <a href={`https://wa.me/${String(selected.phones[0]).replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="flex-1 py-2.5 rounded-xl bg-emerald-50 text-[#27AE60] text-xs font-bold inline-flex items-center justify-center gap-1">
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                  </a>
                </>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={() =>
                    setEditClient({
                      ...selected,
                      phoneText: Array.isArray(selected.phones) && selected.phones[0] ? selected.phones[0] : '',
                    })
                  }
                  className="px-3 py-2.5 rounded-xl bg-black text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
              )}
              {isSuperAdmin && (
                <button type="button" onClick={() => handleDelete(selected)} className="px-3 py-2.5 rounded-xl border border-red-200 text-[#E74C3C] text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {editClient && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setEditClient(null)}>
          <form onSubmit={handleUpdateClient} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Edit Client</h3>
              <button type="button" onClick={() => setEditClient(null)}><X className="w-4 h-4" /></button>
            </div>
            <input value={editClient.name || ''} onChange={(e) => setEditClient({ ...editClient, name: e.target.value })} placeholder="Name *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={editClient.contactPerson || ''} onChange={(e) => setEditClient({ ...editClient, contactPerson: e.target.value })} placeholder="Contact Person" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            <input value={editClient.phoneText || ''} onChange={(e) => setEditClient({ ...editClient, phoneText: e.target.value })} placeholder="Primary Phone" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            <input value={editClient.taxId || ''} onChange={(e) => setEditClient({ ...editClient, taxId: e.target.value })} placeholder="GSTIN" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Save Changes</button>
          </form>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setCreateOpen(false)}>
          <form onSubmit={handleCreate} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">New Client</h3>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="flex gap-1.5">
              {(['B2B', 'B2B2C', 'B2C'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setBusinessMode(m)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    businessMode === m ? 'bg-black text-white' : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Company / Client Name *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+91...) *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <div className="grid grid-cols-2 gap-2">
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City *" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
              <input value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="Pincode *" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={state} onChange={(e) => setState(e.target.value)} placeholder="State *" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
              <input value={taxId} onChange={(e) => setTaxId(e.target.value)} placeholder="GSTIN (optional)" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Save Client</button>
          </form>
        </div>
      )}
    </div>
  );
}
