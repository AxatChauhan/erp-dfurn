'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { RolePermissionsPanel, UserAccessModal } from './PermissionsManager';
import type { PermissionMap } from '@/lib/rbac/permissions';

type EmployeeSummary = {
  id: string;
  name: string;
  employeeCode: string;
  designation: string;
  phone?: string | null;
  isActive?: boolean;
};

type ERPUser = {
  id: string;
  name: string;
  username: string;
  role: string;
  employeeId: string | null;
  customPermissions?: { overrides?: Record<string, boolean> } | null;
  employee?: EmployeeSummary | null;
  createdAt?: string;
};

type IssuedCredentials = {
  name: string;
  username: string;
  password: string;
  role: string;
  actionLabel: 'Created' | 'Updated';
};

const ROLE_OPTIONS = [
  { value: 'LEAD_ANALYST', label: 'Lead Analyst (Leads & Calls Only)' },
  { value: 'SALES', label: 'Sales Rep (CRM & Leads)' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'INVENTORY', label: 'Inventory Admin' },
  { value: 'FINANCE', label: 'Finance Dept' },
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
];

function generateReadablePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  const bytes = new Uint8Array(10);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = 'Df';
  for (let i = 0; i < bytes.length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function getRoleBadgeStyle(role: string): string {
  if (role === 'SUPER_ADMIN') return 'bg-purple-50 text-purple-700 border-purple-200';
  if (role.startsWith('LEAD_ANALYST')) return 'bg-emerald-50 text-emerald-700 border-emerald-200 font-bold';
  if (role === 'MANAGER') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-blue-50 text-blue-700 border-blue-200';
}

export default function UsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<ERPUser[]>([]);
  const [unlinkedEmployees, setUnlinkedEmployees] = useState<EmployeeSummary[]>([]);
  const [rolePermissions, setRolePermissions] = useState<Record<string, PermissionMap>>({});
  const [activeTab, setActiveTab] = useState<'users' | 'roles'>('users');
  const [accessModalUser, setAccessModalUser] = useState<ERPUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ERPUser | null>(null);
  const [issuedCreds, setIssuedCreds] = useState<IssuedCredentials | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState('');

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setIsLoading(true);
    setPageError('');
    try {
      const [res, permRes] = await Promise.all([
        fetch('/api/users?includeMeta=1'),
        fetch('/api/users/permissions'),
      ]);
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          router.replace('/lead-engine');
          return;
        }
        throw new Error('Failed to load user accounts');
      }
      const data = await res.json();
      setUsers(Array.isArray(data?.users) ? data.users : Array.isArray(data) ? data : []);
      setUnlinkedEmployees(Array.isArray(data?.unlinkedEmployees) ? data.unlinkedEmployees : []);
      if (permRes.ok) {
        const permData = await permRes.json();
        if (permData?.rolePermissions) {
          setRolePermissions(permData.rolePermissions);
        }
      }
    } catch (err: any) {
      setPageError(err?.message || 'Unable to load users.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore clipboard permission failures cleanly
    }
  };

  const handleDeleteUser = async (user: ERPUser) => {
    if (!window.confirm(`Remove user login "${user.username}" (${user.name})? Their historical enquiries will be kept under Admin.`)) {
      return;
    }
    setDeletingId(user.id);
    setPageError('');
    try {
      const res = await fetch(`/api/users/${user.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPageError(data.error || 'Failed to delete user.');
        return;
      }
      setIssuedCreds((prev) => (prev?.username === user.username ? null : prev));
      await fetchUsers();
    } catch (err: any) {
      setPageError(err?.message || 'Network error deleting user.');
    } finally {
      setDeletingId(null);
    }
  };

  const callerEnabledCount = users.filter((u) => Boolean(u.employee)).length;

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-4 animate-slide-up stagger-1">
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
            TOTAL ERP USERS
          </div>
          <div className="text-3xl font-bold text-gray-900">{users.length}</div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
            ACTIVE ROLES
          </div>
          <div className="text-3xl font-bold text-gray-900">
            {new Set(users.map((u) => u.role)).size}
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]">
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
            LEAD &amp; CALLER ACCOUNTS
          </div>
          <div className="text-3xl font-bold text-gray-900">{callerEnabledCount}</div>
        </div>
      </div>

      {issuedCreds && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                <KeyRound size={16} className="text-emerald-700" />
                <span>
                  Credentials {issuedCreds.actionLabel} for {issuedCreds.name}
                </span>
              </div>
              <p className="text-xs text-emerald-800 mt-0.5">
                Save or copy these credentials now. Passwords are stored hashed and cannot be viewed later without resetting.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs font-mono bg-white border border-emerald-200 rounded-lg px-3 py-2 text-gray-900">
                <span>
                  <strong className="font-sans text-gray-500">Username:</strong> {issuedCreds.username}
                </span>
                <span className="text-gray-300">|</span>
                <span>
                  <strong className="font-sans text-gray-500">Password:</strong> {issuedCreds.password}
                </span>
                <span className="text-gray-300">|</span>
                <span>
                  <strong className="font-sans text-gray-500">Role:</strong> {issuedCreds.role.replace(/_/g, ' ')}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const origin = typeof window !== 'undefined' ? window.location.origin : '';
                  const text = [
                    `D'furn ERP Login Credentials (${issuedCreds.name})`,
                    `Portal: ${origin}/login`,
                    `Username: ${issuedCreds.username}`,
                    `Password: ${issuedCreds.password}`,
                    `Role: ${issuedCreds.role.replace(/_/g, ' ')}`,
                  ].join('\n');
                  handleCopy(text, 'issued-creds');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#000000] text-white text-xs font-bold cursor-pointer"
              >
                {copiedId === 'issued-creds' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedId === 'issued-creds' ? 'Copied Credentials' : 'Copy Credentials'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIssuedCreds(null)}
                className="p-2 rounded-lg border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                aria-label="Dismiss credentials banner"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {pageError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 flex items-center justify-between">
          <span>{pageError}</span>
          <button type="button" onClick={() => setPageError('')} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 animate-slide-up stagger-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
              activeTab === 'users'
                ? 'bg-[#000000] text-white border-[#000000]'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            Users &amp; Individuals
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`px-4 py-2 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
              activeTab === 'roles'
                ? 'bg-[#000000] text-white border-[#000000]'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            Role Permissions Matrix
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setIsModalOpen(true);
          }}
          className="text-sm font-bold bg-[#ff7f11] hover:bg-[#e06d0b] text-white px-5 py-2.5 rounded-lg shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
        >
          <Plus size={16} />
          <span>New User</span>
        </button>
      </div>

      {activeTab === 'roles' ? (
        <RolePermissionsPanel
          rolePermissions={rolePermissions}
          onSaved={(savedRole, savedPerms) => {
            setRolePermissions((prev) => ({
              ...prev,
              [savedRole]: savedPerms,
            }));
          }}
        />
      ) : (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-x-auto p-2 animate-slide-up stagger-2">
        <table className="min-w-full">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                Name
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                Username
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                Role
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                Caller / Employee Link
              </th>
              <th className="px-6 py-4 text-right text-xs font-bold text-gray-400 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} className="border-b border-gray-50 last:border-0 animate-pulse">
                  <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-32" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-24" /></td>
                  <td className="px-6 py-4"><div className="h-6 bg-gray-200 rounded-full w-24" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-32" /></td>
                  <td className="px-6 py-4"><div className="h-4 bg-gray-200 rounded w-20 ml-auto" /></td>
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-sm text-gray-400">
                  No users found.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50/50 transition-colors border-b border-gray-50 last:border-0">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                    {u.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                    <div className="inline-flex items-center gap-1.5 font-mono text-xs bg-gray-100 px-2.5 py-1 rounded-md">
                      <span>{u.username}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(u.username, `usr-${u.id}`)}
                        className="text-gray-400 hover:text-gray-800 cursor-pointer"
                        title="Copy username"
                      >
                        {copiedId === `usr-${u.id}` ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2.5 py-0.5 inline-flex text-xs leading-5 font-semibold rounded-full border ${getRoleBadgeStyle(u.role)}`}>
                      {u.role.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-600">
                    {u.employee ? (
                      <div className="flex items-center gap-1.5">
                        <UserCheck size={14} className="text-emerald-600 shrink-0" />
                        <div>
                          <div className="font-semibold text-gray-900">
                            {u.employee.name} ({u.employee.employeeCode})
                          </div>
                          <div className="text-[11px] text-gray-400">{u.employee.designation}</div>
                        </div>
                      </div>
                    ) : (
                      <span className="inline-flex px-2 py-0.5 rounded bg-gray-100 text-gray-500 font-medium">
                        Portal Only
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-xs">
                    <div className="inline-flex items-center gap-2">
                      {u.role !== 'SUPER_ADMIN' && (
                        <button
                          type="button"
                          onClick={() => setAccessModalUser(u)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                            u.customPermissions?.overrides &&
                            Object.keys(u.customPermissions.overrides).length > 0
                              ? 'border-[#000000] bg-[#FAF8F5] text-[#000000]'
                              : 'border-gray-200 bg-white hover:bg-gray-50 text-gray-700'
                          }`}
                        >
                          <SlidersHorizontal size={12} />
                          <span>
                            {u.customPermissions?.overrides &&
                            Object.keys(u.customPermissions.overrides).length > 0
                              ? `Access (${Object.keys(u.customPermissions.overrides).length})`
                              : 'Access'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUser(u);
                          setIsModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold cursor-pointer"
                      >
                        <Pencil size={12} />
                        <span>Edit / Creds</span>
                      </button>
                      {u.role !== 'SUPER_ADMIN' && (
                        <button
                          type="button"
                          disabled={deletingId === u.id}
                          onClick={() => handleDeleteUser(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === u.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      )}

      {accessModalUser && (
        <UserAccessModal
          user={accessModalUser}
          rolePermissions={rolePermissions}
          onClose={() => setAccessModalUser(null)}
          onSaved={() => {
            setAccessModalUser(null);
            fetchUsers();
          }}
        />
      )}

      {isModalOpen && (
        <UserModal
          editingUser={editingUser}
          unlinkedEmployees={unlinkedEmployees}
          onClose={() => {
            setIsModalOpen(false);
            setEditingUser(null);
          }}
          onSuccess={(creds) => {
            if (creds) setIssuedCreds(creds);
            setIsModalOpen(false);
            setEditingUser(null);
            fetchUsers();
          }}
        />
      )}
    </div>
  );
}

function UserModal({
  editingUser,
  unlinkedEmployees,
  onClose,
  onSuccess,
}: {
  editingUser: ERPUser | null;
  unlinkedEmployees: EmployeeSummary[];
  onClose: () => void;
  onSuccess: (creds: IssuedCredentials | null) => void;
}) {
  const isEditing = Boolean(editingUser);
  const [name, setName] = useState(editingUser?.name || '');
  const [username, setUsername] = useState(editingUser?.username || '');
  const [password, setPassword] = useState(isEditing ? '' : generateReadablePassword());
  const [showPassword, setShowPassword] = useState(!isEditing);
  const [role, setRole] = useState(editingUser?.role || 'LEAD_ANALYST');
  const [employeeMode, setEmployeeMode] = useState<'create' | 'link' | 'none'>(
    editingUser?.employeeId
      ? 'link'
      : editingUser
      ? 'none'
      : 'create'
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(editingUser?.employeeId || '');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleRoleChange = (nextRole: string) => {
    setRole(nextRole);
    if (!isEditing) {
      if (nextRole === 'SALES' || nextRole.startsWith('LEAD_ANALYST')) {
        if (employeeMode === 'none') setEmployeeMode('create');
      } else if (nextRole === 'SUPER_ADMIN') {
        setEmployeeMode('none');
      }
    }
  };

  const handleNameBlur = () => {
    if (!isEditing && !username.trim() && name.trim()) {
      const slug = name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (slug.length >= 3) setUsername(slug);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSaving(true);

    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        username: username.trim().toLowerCase(),
        role,
      };

      if (password.trim()) {
        payload.password = password;
      }

      if (employeeMode === 'create') {
        payload.createEmployee = true;
        payload.employeeId = null;
        if (phone.trim()) payload.phone = phone.trim();
        if (designation.trim()) payload.designation = designation.trim();
      } else if (employeeMode === 'link') {
        payload.createEmployee = false;
        payload.employeeId = selectedEmployeeId || null;
      } else {
        payload.createEmployee = false;
        payload.employeeId = null;
      }

      const url = editingUser ? `/api/users/${editingUser.id}` : '/api/users';
      const method = editingUser ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || `Failed to save user (${res.status}).`);
        return;
      }

      const credsToShow: IssuedCredentials | null = password.trim()
        ? {
            name: data.name || name.trim(),
            username: data.username || username.trim().toLowerCase(),
            password,
            role: data.role || role,
            actionLabel: isEditing ? 'Updated' : 'Created',
          }
        : null;

      onSuccess(credsToShow);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while saving user.');
    } finally {
      setIsSaving(false);
    }
  };

  const employeeLinkOptions = editingUser?.employee
    ? [editingUser.employee, ...unlinkedEmployees.filter((e) => e.id !== editingUser.employee?.id)]
    : unlinkedEmployees;

  return (
    <div
      className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs flex justify-end z-50"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md h-full shadow-xl flex flex-col animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {isEditing ? `Edit User: ${editingUser?.username}` : 'Create ERP User & Credentials'}
            </h2>
            <p className="text-xs text-gray-500">
              {isEditing
                ? 'Update role, employee link, or assign a new password.'
                : 'Issue login credentials and link a caller/employee profile.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-900 font-bold text-xl transition-colors cursor-pointer"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex-1 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Full Name
            </label>
            <input
              required
              type="text"
              placeholder="e.g. Riya Mehta"
              className="block w-full rounded-lg border-gray-300 shadow-xs p-2.5 border text-sm focus:ring-2 outline-none"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={handleNameBlur}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Username
            </label>
            <input
              required
              type="text"
              placeholder="e.g. riya.mehta"
              className="block w-full rounded-lg border-gray-300 shadow-xs p-2.5 border text-sm font-mono focus:ring-2 outline-none"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
                {isEditing ? 'New Password (leave blank to keep current)' : 'Password'}
              </label>
              <button
                type="button"
                onClick={() => {
                  setPassword(generateReadablePassword());
                  setShowPassword(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#ff7f11] hover:text-[#e06d0b] cursor-pointer"
              >
                <RefreshCw size={11} />
                <span>Generate</span>
              </button>
            </div>
            <div className="relative">
              <input
                required={!isEditing}
                minLength={isEditing ? undefined : 6}
                type={showPassword ? 'text' : 'password'}
                placeholder={isEditing ? 'Enter new password to reset' : 'Minimum 6 characters'}
                className="block w-full rounded-lg border-gray-300 shadow-xs p-2.5 pr-10 border text-sm font-mono focus:ring-2 outline-none"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              System Role
            </label>
            <select
              required
              className="block w-full rounded-lg border-gray-300 shadow-xs p-2.5 border text-sm bg-white"
              value={role}
              onChange={(e) => handleRoleChange(e.target.value)}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              {!ROLE_OPTIONS.some((o) => o.value === role) && (
                <option value={role}>{role.replace(/_/g, ' ')}</option>
              )}
            </select>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-gray-600">
              Caller &amp; Employee Profile Link
            </div>
            <div className="space-y-1.5 text-xs">
              {(!isEditing || !editingUser?.employeeId) && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="employeeMode"
                    checked={employeeMode === 'create'}
                    onChange={() => setEmployeeMode('create')}
                  />
                  <span className="font-semibold text-gray-800">
                    Auto-create Employee profile (for assigning Leads &amp; Enquiries)
                  </span>
                </label>
              )}
              {employeeLinkOptions.length > 0 && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="employeeMode"
                    checked={employeeMode === 'link'}
                    onChange={() => {
                      setEmployeeMode('link');
                      if (!selectedEmployeeId && employeeLinkOptions[0]) {
                        setSelectedEmployeeId(employeeLinkOptions[0].id);
                      }
                    }}
                  />
                  <span className="font-semibold text-gray-800">
                    {editingUser?.employeeId ? 'Linked Employee profile' : 'Link to existing HRM Employee'}
                  </span>
                </label>
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="employeeMode"
                  checked={employeeMode === 'none'}
                  onChange={() => setEmployeeMode('none')}
                />
                <span className="text-gray-700">Portal Login Only (no caller / employee profile)</span>
              </label>
            </div>

            {employeeMode === 'create' && (
              <div className="grid grid-cols-1 gap-2 pt-1">
                <input
                  type="text"
                  placeholder="Phone (optional)"
                  className="block w-full rounded-lg border-gray-300 bg-white p-2 border text-xs"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Designation (optional, defaults by role)"
                  className="block w-full rounded-lg border-gray-300 bg-white p-2 border text-xs"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                />
              </div>
            )}

            {employeeMode === 'link' && employeeLinkOptions.length > 0 && (
              <select
                className="block w-full rounded-lg border-gray-300 bg-white p-2 border text-xs"
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
              >
                <option value="">Select Employee...</option>
                {employeeLinkOptions.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.employeeCode} - {emp.designation})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border text-sm text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              disabled={isSaving}
              type="submit"
              className="px-4 py-2 bg-[#000000] hover:bg-gray-800 text-white rounded-lg text-sm font-bold transition-all disabled:opacity-70 flex items-center gap-2 cursor-pointer"
            >
              {isSaving && <Loader2 size={15} className="animate-spin" />}
              <span>
                {isSaving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create User & Issue Creds'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
