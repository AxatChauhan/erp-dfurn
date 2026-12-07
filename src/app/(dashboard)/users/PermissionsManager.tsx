'use client';

import React, { useMemo, useState } from 'react';
import { Check, Loader2, Lock, RotateCcw, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import {
  buildEffectivePermissionMap,
  normalizeCustomPermissions,
  normalizePermissionRole,
  PERMISSION_MODULES,
  ROLE_LABELS,
  type PermissionMap,
} from '@/lib/rbac/permissions';

export type ManagedUser = {
  id: string;
  name: string;
  username: string;
  role: string;
  customPermissions?: { overrides?: Record<string, boolean> } | null;
};

interface RolePermissionsPanelProps {
  rolePermissions: Record<string, PermissionMap>;
  onSaved: (role: string, permissions: PermissionMap) => void;
}

export function RolePermissionsPanel({ rolePermissions, onSaved }: RolePermissionsPanelProps) {
  const editableRoles = ['SALES', 'LEAD_ANALYST', 'MANAGER', 'INVENTORY', 'FINANCE'] as const;
  const [selectedRole, setSelectedRole] = useState<string>('SALES');
  const [drafts, setDrafts] = useState<Record<string, PermissionMap>>(() => ({ ...rolePermissions }));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const currentMap: PermissionMap = useMemo(
    () =>
      drafts[selectedRole] ||
      rolePermissions[selectedRole] ||
      buildEffectivePermissionMap(selectedRole),
    [drafts, rolePermissions, selectedRole]
  );

  const toggleFeature = (key: string, nextVal: boolean) => {
    setNotice(null);
    setDrafts((prev) => ({
      ...prev,
      [selectedRole]: {
        ...(prev[selectedRole] || rolePermissions[selectedRole] || buildEffectivePermissionMap(selectedRole)),
        [key]: nextVal,
      },
    }));
  };

  const toggleModuleAll = (featureKeys: string[], enable: boolean) => {
    setNotice(null);
    setDrafts((prev) => {
      const next = {
        ...(prev[selectedRole] || rolePermissions[selectedRole] || buildEffectivePermissionMap(selectedRole)),
      };
      for (const key of featureKeys) {
        if (key !== 'users.manage') next[key] = enable;
      }
      return { ...prev, [selectedRole]: next };
    });
  };

  const handleSaveRole = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/users/permissions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: selectedRole,
          permissions: currentMap,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Could not save role permissions.' });
        return;
      }
      onSaved(selectedRole, data.permissions);
      setNotice({
        type: 'ok',
        text: `Saved default access for ${ROLE_LABELS[selectedRole] || selectedRole}.`,
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Network error saving role permissions.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
        <div>
          <h3 className="text-base font-extrabold text-[#000000]">
            Role Module &amp; Feature Defaults
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Grant or revoke full modules and specific actions inside each module for each role. Super Admin always keeps full access.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveRole}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#000000] hover:bg-gray-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          <span>{saving ? 'Saving...' : `Save ${ROLE_LABELS[selectedRole] || selectedRole} Defaults`}</span>
        </button>
      </div>

      {/* Role Selector Pills */}
      <div className="flex flex-wrap items-center gap-2 mt-4">
        {editableRoles.map((r) => {
          const active = selectedRole === r;
          return (
            <button
              key={r}
              type="button"
              onClick={() => {
                setSelectedRole(r);
                setNotice(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#000000] text-white border-[#000000]'
                  : 'bg-[#FAF8F5] text-gray-700 border-gray-200 hover:bg-gray-100'
              }`}
            >
              {ROLE_LABELS[r] || r}
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          className={`mt-4 px-3.5 py-2.5 rounded-lg text-xs font-semibold border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Hierarchical Module & Sub-feature Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
        {PERMISSION_MODULES.filter((m) => m.moduleKey !== 'users').map((mod) => {
          const keys = mod.features.map((f) => f.key);
          const enabledCount = keys.filter((k) => Boolean(currentMap[k])).length;
          const allOn = enabledCount === keys.length;

          return (
            <div
              key={mod.moduleKey}
              className="rounded-xl border border-gray-200 bg-[#FAF8F5]/60 p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-gray-200/70">
                  <div>
                    <div className="text-sm font-extrabold text-[#000000]">{mod.label}</div>
                    <div className="text-[11px] text-gray-500">{mod.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleModuleAll(keys, !allOn)}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold border cursor-pointer shrink-0 ${
                      allOn
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {allOn ? 'Revoke All' : 'Grant All'}
                  </button>
                </div>

                <div className="mt-3 space-y-2">
                  {mod.features.map((feat) => {
                    const checked = Boolean(currentMap[feat.key]);
                    return (
                      <label
                        key={feat.key}
                        className="flex items-start gap-2.5 p-2 rounded-lg bg-white border border-gray-100 hover:border-gray-300 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => toggleFeature(feat.key, e.target.checked)}
                          className="mt-0.5 accent-black cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-gray-900">{feat.label}</div>
                          <div className="text-[11px] text-gray-500">{feat.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-end">
        <button
          type="button"
          onClick={handleSaveRole}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#000000] hover:bg-gray-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          <span>{saving ? 'Saving...' : `Save ${ROLE_LABELS[selectedRole] || selectedRole} Defaults`}</span>
        </button>
      </div>
    </div>
  );
}

interface UserAccessModalProps {
  user: ManagedUser;
  rolePermissions: Record<string, PermissionMap>;
  onClose: () => void;
  onSaved: () => void;
}

export function UserAccessModal({
  user,
  rolePermissions,
  onClose,
  onSaved,
}: UserAccessModalProps) {
  const canonicalRole = normalizePermissionRole(user.role);
  const roleBaseline = useMemo(
    () => rolePermissions[canonicalRole] || buildEffectivePermissionMap(canonicalRole),
    [rolePermissions, canonicalRole]
  );

  const initialOverrides = useMemo(
    () => normalizeCustomPermissions(user.customPermissions)?.overrides || {},
    [user.customPermissions]
  );

  const [overrides, setOverrides] = useState<Record<string, boolean>>(initialOverrides);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const overrideCount = Object.keys(overrides).length;

  const setFeatureState = (key: string, nextEffective: boolean) => {
    setOverrides((prev) => {
      const next = { ...prev };
      const baseVal = Boolean(roleBaseline[key]);
      if (nextEffective === baseVal) {
        delete next[key];
      } else {
        next[key] = nextEffective;
      }
      return next;
    });
  };

  const resetToRoleDefaults = () => {
    setOverrides({});
  };

  const applyViewLeadsOnlyPreset = () => {
    const next: Record<string, boolean> = {};
    for (const mod of PERMISSION_MODULES) {
      for (const feat of mod.features) {
        const want = feat.key === 'leads.view';
        const baseVal = Boolean(roleBaseline[feat.key]);
        if (want !== baseVal) {
          next[feat.key] = want;
        }
      }
    }
    setOverrides(next);
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const payloadCustom = Object.keys(overrides).length > 0 ? { overrides } : null;
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customPermissions: payloadCustom }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to save user permissions.');
        return;
      }
      onSaved();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error saving permissions.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col border border-gray-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#FAF8F5] rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#000000] text-white flex items-center justify-center">
              <SlidersHorizontal size={16} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#000000]">
                Individual Access: {user.name}
              </h3>
              <p className="text-xs text-gray-500">
                @{user.username} ({ROLE_LABELS[canonicalRole] || user.role}) -{' '}
                {overrideCount === 0
                  ? 'Following Role Defaults'
                  : `${overrideCount} custom override(s)`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-900 p-1 cursor-pointer"
            aria-label="Close access modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          {canonicalRole === 'SUPER_ADMIN' ? (
            <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 font-semibold flex items-center gap-2">
              <ShieldCheck size={16} />
              <span>Super Admin accounts always retain full system access across every module.</span>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F5] border border-gray-200 rounded-xl px-3.5 py-2.5">
                <div className="text-xs text-gray-700">
                  Toggle individual grants or restrictions below. Items differing from the{' '}
                  <strong>{ROLE_LABELS[canonicalRole] || canonicalRole}</strong> default show an explicit badge.
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={applyViewLeadsOnlyPreset}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-[11px] font-bold text-gray-800 hover:bg-gray-50 cursor-pointer"
                  >
                    <span>View Leads Only</span>
                  </button>
                  {overrideCount > 0 && (
                    <button
                      type="button"
                      onClick={resetToRoleDefaults}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-[11px] font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      <RotateCcw size={11} />
                      <span>Reset to Role Defaults</span>
                    </button>
                  )}
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {PERMISSION_MODULES.filter((m) => m.moduleKey !== 'users').map((mod) => (
                  <div
                    key={mod.moduleKey}
                    className="rounded-xl border border-gray-200 p-3.5 bg-white space-y-2"
                  >
                    <div className="text-xs font-extrabold uppercase tracking-wider text-gray-800 pb-1.5 border-b border-gray-100 flex items-center justify-between">
                      <span>{mod.label}</span>
                      <Lock size={12} className="text-gray-400" />
                    </div>
                    {mod.features.map((feat) => {
                      const baseVal = Boolean(roleBaseline[feat.key]);
                      const hasOverride = Object.prototype.hasOwnProperty.call(overrides, feat.key);
                      const effective = hasOverride ? overrides[feat.key] : baseVal;

                      return (
                        <label
                          key={feat.key}
                          className={`flex items-start justify-between gap-2 p-2 rounded-lg border cursor-pointer ${
                            hasOverride
                              ? effective
                                ? 'bg-emerald-50/70 border-emerald-200'
                                : 'bg-red-50/70 border-red-200'
                              : 'bg-gray-50/60 border-gray-100'
                          }`}
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={effective}
                              onChange={(e) => setFeatureState(feat.key, e.target.checked)}
                              className="mt-0.5 accent-black cursor-pointer"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-gray-900">{feat.label}</div>
                              <div className="text-[10.5px] text-gray-500">{feat.description}</div>
                            </div>
                          </div>
                          {hasOverride && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold shrink-0 ${
                                effective
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {effective ? 'Granted' : 'Revoked'}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-gray-100 flex items-center justify-end gap-2 bg-white rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 cursor-pointer"
          >
            Cancel
          </button>
          {canonicalRole !== 'SUPER_ADMIN' && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#000000] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 size={13} className="animate-spin" />}
              <span>{saving ? 'Saving...' : 'Save User Access'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
