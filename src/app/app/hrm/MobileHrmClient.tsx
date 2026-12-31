'use client';

import React, { useState } from 'react';
import { Loader2, LogIn, LogOut, Pencil, Plus, X } from 'lucide-react';
import { toast } from 'sonner';

export default function MobileHrmClient({
  initialEmployees,
  departments,
  todayIso,
  canAttendance,
  canManageEmployees,
  isSuperAdmin,
}: {
  initialEmployees: any[];
  departments: Array<{ id: string; name: string }>;
  todayIso: string;
  canAttendance: boolean;
  canManageEmployees: boolean;
  isSuperAdmin: boolean;
}) {
  const [tab, setTab] = useState<'attendance' | 'employees'>(canAttendance ? 'attendance' : 'employees');
  const [employees, setEmployees] = useState(initialEmployees);
  const [busy, setBusy] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [editEmp, setEditEmp] = useState<any | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('Fitter / Carpenter');
  const [departmentId, setDepartmentId] = useState(departments[0]?.id || '');
  const [payType, setPayType] = useState('Daily');
  const [baseRate, setBaseRate] = useState('800');

  const reload = async () => {
    const [boardRes, empRes] = await Promise.all([
      canAttendance ? fetch(`/api/hrm/attendance?date=${todayIso}`, { cache: 'no-store' }) : Promise.resolve(null),
      canManageEmployees ? fetch('/api/hrm/employees', { cache: 'no-store' }) : Promise.resolve(null),
    ]);
    const board = boardRes && boardRes.ok ? await boardRes.json().catch(() => null) : null;
    const emps = empRes && empRes.ok ? await empRes.json().catch(() => null) : null;
    const allBoardEmps = board?.buckets
      ? [...(board.buckets.notCheckedIn || []), ...(board.buckets.onGoing || []), ...(board.buckets.checkedOut || [])]
      : null;
    if (Array.isArray(emps)) {
      const punchMap = new Map<string, any[]>();
      (allBoardEmps || []).forEach((e: any) => {
        punchMap.set(e.id, e.punches || []);
      });
      setEmployees(emps.map((e: any) => ({ ...e, punches: punchMap.get(e.id) || [] })));
    } else if (allBoardEmps) {
      setEmployees(allBoardEmps);
    }
  };

  const punch = async (employeeId: string, type: 'In' | 'Out') => {
    if (!canAttendance) return;
    setBusy(true);
    try {
      const res = await fetch('/api/hrm/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId, type, date: todayIso, source: 'MobileApp' }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Punch failed.');
      else {
        toast.success(`Punched ${type}.`);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const addEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageEmployees) return;
    setBusy(true);
    try {
      const res = await fetch('/api/hrm/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          designation,
          departmentId,
          payType,
          baseRate: Number(baseRate || 0),
        }),
      });
      const d = await res.json();
      if (!res.ok) toast.error(d.error || 'Could not add employee.');
      else {
        toast.success(`Added ${d.employeeCode || name}`);
        setAddOpen(false);
        setName('');
        setPhone('');
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const saveEditEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageEmployees || !editEmp) return;
    setBusy(true);
    try {
      const payload: Record<string, any> = {
        name: editEmp.name,
        phone: editEmp.phone,
        designation: editEmp.designation,
        isActive: editEmp.isActive !== false,
      };
      if (isSuperAdmin && editEmp.baseRate !== null && editEmp.baseRate !== undefined) {
        payload.baseRate = Number(editEmp.baseRate || 0);
      }
      const res = await fetch(`/api/hrm/employees/${editEmp.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || 'Could not update employee.');
      } else {
        toast.success('Employee updated.');
        setEditEmp(null);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const activeEmps = employees.filter((e) => e.isActive !== false);

  return (
    <div className="space-y-3">
      {busy && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center text-white">
          <Loader2 className="w-7 h-7 animate-spin text-[#FF7700]" />
        </div>
      )}

      <div className="flex gap-1.5 items-center">
        {canAttendance && (
          <button
            type="button"
            onClick={() => setTab('attendance')}
            className={`flex-1 py-2 rounded-full text-xs font-bold cursor-pointer ${
              tab === 'attendance' ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'
            }`}
          >
            Attendance ({todayIso})
          </button>
        )}
        {canManageEmployees && (
          <button
            type="button"
            onClick={() => setTab('employees')}
            className={`flex-1 py-2 rounded-full text-xs font-bold cursor-pointer ${
              tab === 'employees' ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'
            }`}
          >
            Employees ({activeEmps.length})
          </button>
        )}
        {canManageEmployees && (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="h-9 px-3 rounded-full bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Staff
          </button>
        )}
      </div>

      {tab === 'attendance' && canAttendance && (
        <div className="space-y-2">
          {activeEmps.map((emp) => {
            const punches = emp.punches || [];
            const last = punches[punches.length - 1];
            const isIn = last?.type === 'In';
            const isOut = last?.type === 'Out';
            return (
              <div key={emp.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-gray-500">
                    {emp.employeeCode} · {emp.department?.name || 'Workshop'}
                  </div>
                  <div className="text-sm font-bold text-black truncate">{emp.name}</div>
                  <div className="text-[11px] text-gray-500">
                    {isIn ? 'On-Going Shift' : isOut ? 'Checked Out' : 'Not Checked In'}
                  </div>
                </div>
                {canAttendance && (
                  <button
                    type="button"
                    onClick={() => punch(emp.id, isIn ? 'Out' : 'In')}
                    className={`h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                      isIn ? 'bg-black text-white' : 'bg-[#27AE60] text-white'
                    }`}
                  >
                    {isIn ? <LogOut className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
                    {isIn ? 'Out' : 'In'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'employees' && canManageEmployees && (
        <div className="space-y-2">
          {employees.map((emp) => (
            <div key={emp.id} className="bg-white rounded-2xl p-3.5 border border-gray-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-black">{emp.name}</div>
                <div className="text-[11px] text-gray-500">
                  {emp.employeeCode} · {emp.designation} · {emp.department?.name || ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="text-right text-xs font-bold text-black">
                  {emp.baseRate ? `₹${emp.baseRate}/${emp.payType === 'Daily' ? 'day' : 'mo'}` : '–'}
                </div>
                {canManageEmployees && (
                  <button
                    type="button"
                    onClick={() => setEditEmp({ ...emp })}
                    className="p-1.5 rounded-lg border border-gray-200 text-black cursor-pointer"
                    aria-label="Edit employee"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {canManageEmployees && addOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setAddOpen(false)}>
          <form onSubmit={addEmployee} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Add Employee</h3>
              <button type="button" onClick={() => setAddOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Designation *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select value={payType} onChange={(e) => setPayType(e.target.value)} className="h-10 px-3 rounded-xl border border-gray-200 text-xs">
                <option value="Daily">Daily Wage</option>
                <option value="Monthly">Monthly Salary</option>
              </select>
              <input type="number" value={baseRate} onChange={(e) => setBaseRate(e.target.value)} placeholder="Base Rate ₹" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" />
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">Save Employee</button>
          </form>
        </div>
      )}

      {canManageEmployees && editEmp && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setEditEmp(null)}>
          <form onSubmit={saveEditEmployee} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-black">Edit {editEmp.employeeCode}</h3>
              <button type="button" onClick={() => setEditEmp(null)}><X className="w-4 h-4" /></button>
            </div>
            <input value={editEmp.name || ''} onChange={(e) => setEditEmp({ ...editEmp, name: e.target.value })} placeholder="Name *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <input value={editEmp.designation || ''} onChange={(e) => setEditEmp({ ...editEmp, designation: e.target.value })} placeholder="Designation *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
            <div className="grid grid-cols-2 gap-2">
              {isSuperAdmin && editEmp.baseRate !== null && editEmp.baseRate !== undefined && (
                <input type="number" value={editEmp.baseRate} onChange={(e) => setEditEmp({ ...editEmp, baseRate: e.target.value })} placeholder="Base Rate ₹" className="h-10 px-3 rounded-xl border border-gray-200 text-xs" />
              )}
              <label className="flex items-center gap-2 text-xs font-semibold px-2">
                <input type="checkbox" checked={editEmp.isActive !== false} onChange={(e) => setEditEmp({ ...editEmp, isActive: e.target.checked })} />
                <span>Active Staff</span>
              </label>
            </div>
            <button type="submit" className="w-full py-3 rounded-xl bg-black text-white text-xs font-bold cursor-pointer">Save Changes</button>
          </form>
        </div>
      )}
    </div>
  );
}
