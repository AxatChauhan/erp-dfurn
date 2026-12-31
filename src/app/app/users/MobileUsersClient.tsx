'use client';

import React, { useState } from 'react';
import { Loader2, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSION_MODULES, ROLE_LABELS, type PermissionMap } from '@/lib/rbac/permissions';

export default function MobileUsersClient({
  initialUsers,
  initialRolePerms,
  currentUserId,
}: {
  initialUsers: any[];
  initialRolePerms: Record<string, PermissionMap>;
  currentUserId: string;
}) {
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [users, setUsers] = useState(initialUsers);
  const [rolePerms, setRolePerms] = useState(initialRolePerms);
  const [selRole, setSelRole] = useState('SALES');
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('SALES');

  const reload = async () => {
    const res = await fetch('/api/users', { cache: 'no-store' });
    const d = await res.json();
    if (Array.isArray(d)) setUsers(d);
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, username, password, role }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not create user.');
      else {
        toast.success(`Created user ${d.username}`);
        setCreateOpen(false);
        setName('');
        setUsername('');
        setPassword('');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const deleteUser = async (u: any) => {
    if (!window.confirm(`Delete user ${u.username}?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/users/${u.id}`, { method: 'DELETE' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) toast.error(d.error || 'Could not delete user.');
      else {
        toast.success('User deleted.');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleRoleFeature = (key: string) => {
    setRolePerms((prev) => ({
      ...prev,
      [selRole]: {
        ...(prev[selRole] || {}),
        [key]: !prev[selRole]?.[key],
      },
    }));
  };

  const saveRolePerms = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/users/permissions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: selRole, permissions: rolePerms[selRole] }),
      });
      if (res.ok) toast.success(`Saved ${ROLE_LABELS[selRole] || selRole} permissions.`);
      else toast.error('Failed to save permissions.');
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

      <div className="flex gap-1.5 items-center">
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`flex-1 py-2 rounded-full text-xs font-bold cursor-pointer ${
            tab === 'users' ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          Users ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('roles')}
          className={`flex-1 py-2 rounded-full text-xs font-bold cursor-pointer ${
            tab === 'roles' ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          Role Permissions
        </button>
        {tab === 'users' && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 px-3 rounded-full bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> User
          </button>
        )}
      </div>

      {tab === 'users' ? (
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-black">{u.name}</div>
                <div className="text-[11px] font-mono text-gray-500">
                  @{u.username} · {ROLE_LABELS[u.role] || u.role}
                </div>
              </div>
              {u.id !== currentUserId && (
                <button
                  type="button"
                  onClick={() => deleteUser(u)}
                  className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                  aria-label="Delete user"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {['SALES', 'LEAD_ANALYST', 'MANAGER', 'INVENTORY', 'FINANCE'].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSelRole(r)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                  selRole === r ? 'bg-black text-white' : 'bg-white border border-gray-200 text-gray-700'
                }`}
              >
                {ROLE_LABELS[r] || r}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {PERMISSION_MODULES.filter((m) => m.moduleKey !== 'users').map((mod) => (
              <div key={mod.moduleKey} className="bg-white rounded-2xl p-3.5 border border-gray-200 space-y-2">
                <div className="text-xs font-bold text-black flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#FF7700]" />
                  {mod.label}
                </div>
                <div className="space-y-1.5">
                  {mod.features.map((f) => (
                    <label key={f.key} className="flex items-center justify-between text-xs py-1">
                      <span className="text-gray-700">{f.label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(rolePerms[selRole]?.[f.key])}
                        onChange={() => toggleRoleFeature(f.key)}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={saveRolePerms}
            className="w-full py-3 rounded-2xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer"
          >
            Save {ROLE_LABELS[selRole] || selRole} Permissions
          </button>
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setCreateOpen(false)}>
          <form onSubmit={createUser} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Create ERP User</h3>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 6 chars) *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
              <option value="SALES">Sales Rep</option>
              <option value="LEAD_ANALYST">Lead Analyst</option>
              <option value="MANAGER">Manager</option>
              <option value="INVENTORY">Inventory Admin</option>
              <option value="FINANCE">Finance Dept</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Create User</button>
          </form>
        </div>
      )}
    </div>
  );
}
