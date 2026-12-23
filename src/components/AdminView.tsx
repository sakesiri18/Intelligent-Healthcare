import React, { useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Building2, Plus, Stethoscope, Trash2, Users, Activity } from 'lucide-react';
import { db, handleFirestoreError, logActivity, OperationType } from '../lib/firebase';
import type {
  ActivityLog,
  Department,
  Doctor,
  UserProfile,
  UserRole,
} from '../types';

interface AdminViewProps {
  profile: UserProfile;
  departments: Department[];
  doctors: Doctor[];
  users: UserProfile[];
  activityLogs: ActivityLog[];
  patientCount: number;
  appointmentCount: number;
  billingTotal: number;
  onRefresh: () => Promise<void>;
}

type AdminTab = 'doctors' | 'departments' | 'roles' | 'activity';

export function AdminView({
  profile,
  departments,
  doctors,
  users,
  activityLogs,
  patientCount,
  appointmentCount,
  billingTotal,
  onRefresh,
}: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('doctors');
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Department form
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptFloor, setDeptFloor] = useState('');
  const [deptPhone, setDeptPhone] = useState('');
  const [deptHead, setDeptHead] = useState('');

  // Doctor form
  const [docName, setDocName] = useState('');
  const [docSpecialty, setDocSpecialty] = useState('');
  const [docDeptId, setDocDeptId] = useState(departments[0]?.id || '');
  const [docRoom, setDocRoom] = useState('');
  const [docAvail, setDocAvail] = useState('Mon–Fri, 09:00–17:00');

  const isAdmin = profile.role === 'admin';

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setNotice(null);
    try {
      const code = deptCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      await addDoc(collection(db, 'departments'), {
        code: code.slice(0, 16) || 'DEPT',
        name: deptName.trim().slice(0, 100),
        floor: deptFloor.trim().slice(0, 40),
        phone: deptPhone.trim().slice(0, 40),
        ...(deptHead.trim() ? { headDoctor: deptHead.trim().slice(0, 100) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: 'Added Department',
        entityType: 'department',
        entityRef: code,
        details: `Created department ${deptName.trim()}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setDeptName('');
      setDeptCode('');
      setDeptFloor('');
      setDeptPhone('');
      setDeptHead('');
      setNotice('Department added successfully.');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'departments');
    } finally {
      setSaving(false);
    }
  };

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const dept = departments.find((d) => d.id === docDeptId) || departments[0];
    if (!dept) return;
    setSaving(true);
    setNotice(null);
    try {
      await addDoc(collection(db, 'doctors'), {
        name: docName.trim().slice(0, 120),
        specialty: docSpecialty.trim().slice(0, 100),
        departmentId: dept.id,
        departmentName: dept.name,
        room: docRoom.trim().slice(0, 40),
        availability: docAvail.trim().slice(0, 120),
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: 'Added Physician',
        entityType: 'doctor',
        entityRef: dept.code,
        details: `Added ${docName.trim()} (${docSpecialty.trim()}) to ${dept.name}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setDocName('');
      setDocSpecialty('');
      setDocRoom('');
      setNotice('Physician added to directory.');
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'doctors');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDoctor = async (dr: Doctor) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'doctors', dr.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `doctors/${dr.id}`);
    }
  };

  const handleRoleChange = async (targetUser: UserProfile, nextRole: UserRole) => {
    if (!isAdmin || targetUser.uid === profile.uid) return;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      if (nextRole === 'admin') {
        await setDoc(doc(db, 'admins', targetUser.uid), {
          uid: targetUser.uid,
          email: targetUser.email,
          grantedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'admins', targetUser.uid)).catch(() => {});
      }
      await logActivity({
        action: 'Updated User Role',
        entityType: 'user',
        entityRef: targetUser.email,
        details: `Changed ${targetUser.displayName}'s role to ${nextRole}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setNotice(`Updated ${targetUser.displayName} to ${nextRole}.`);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Patient Records</p>
          <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
            {patientCount}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Appointments</p>
          <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
            {appointmentCount}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Departments / Doctors</p>
          <p className="font-display text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">
            {departments.length} / {doctors.length}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Total Billed</p>
          <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
            ${billingTotal.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-lg w-fit">
        {[
          { id: 'doctors' as AdminTab, label: 'Doctors', icon: Stethoscope },
          { id: 'departments' as AdminTab, label: 'Departments', icon: Building2 },
          ...(isAdmin ? [{ id: 'roles' as AdminTab, label: 'Access Control', icon: Users }] : []),
          { id: 'activity' as AdminTab, label: 'Activity Monitor', icon: Activity },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => {
                setTab(t.id);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === t.id ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="px-4 py-3 text-sm text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg">
          {notice}
        </div>
      )}

      {/* Doctors Tab */}
      {tab === 'doctors' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {isAdmin && (
            <form
              onSubmit={handleAddDoctor}
              className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-base font-semibold text-[#0F172A]">Add Physician</h2>
              <input
                type="text"
                required
                placeholder="Full name (e.g., Dr. Elena Cruz)"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Specialty"
                value={docSpecialty}
                onChange={(e) => setDocSpecialty(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
              <select
                value={docDeptId || departments[0]?.id || ''}
                onChange={(e) => setDocDeptId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Room / Suite (e.g., Suite 310)"
                value={docRoom}
                onChange={(e) => setDocRoom(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Schedule (e.g., Mon–Fri, 09:00–17:00)"
                value={docAvail}
                onChange={(e) => setDocAvail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
              <button
                type="submit"
                disabled={saving || departments.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Physician
              </button>
            </form>
          )}

          <div className={`${isAdmin ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white border border-[#E2E8F0] rounded-xl overflow-hidden`}>
            <div className="divide-y divide-[#E2E8F0]">
              {doctors.length > 0 ? (
                doctors.map((dr) => (
                  <div key={dr.id} className="p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {dr.avatarUrl ? (
                        <img
                          src={dr.avatarUrl}
                          alt={dr.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover object-top border border-[#E2E8F0] shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center text-sm font-semibold shrink-0">
                          {dr.name.replace('Dr. ', '').charAt(0)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-[#0F172A] truncate">{dr.name}</p>
                        <p className="text-xs text-[#64748B] truncate">
                          {dr.specialty} · {dr.departmentName} · {dr.room}
                        </p>
                        <p className="text-xs text-[#64748B] tabular-nums">{dr.availability}</p>
                      </div>
                    </div>
                    {isAdmin && (
                      <button
                        onClick={() => handleDeleteDoctor(dr)}
                        aria-label={`Remove ${dr.name}`}
                        className="p-2 text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-10 text-center text-sm text-[#64748B]">
                  No physicians added yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Departments Tab */}
      {tab === 'departments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {isAdmin && (
            <form
              onSubmit={handleAddDepartment}
              className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Add Department
              </h2>
              <input
                type="text"
                required
                placeholder="Department name"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Short code (e.g., DERM)"
                value={deptCode}
                onChange={(e) => setDeptCode(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-[#E2E8F0] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Floor / Wing"
                value={deptFloor}
                onChange={(e) => setDeptFloor(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Desk phone"
                value={deptPhone}
                onChange={(e) => setDeptPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg"
              />
              <input
                type="text"
                placeholder="Head doctor (optional)"
                value={deptHead}
                onChange={(e) => setDeptHead(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
              >
                Create Department
              </button>
            </form>
          )}

          <div className={`${isAdmin ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white border border-[#E2E8F0] rounded-xl overflow-hidden`}>
            <div className="divide-y divide-[#E2E8F0]">
              {departments.length > 0 ? (
                departments.map((d) => (
                  <div key={d.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-[#0F172A]">
                        {d.name}{' '}
                        <span className="font-mono text-xs text-[#1D4ED8] ml-1">{d.code}</span>
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                        {d.floor} · Ext {d.phone}
                        {d.headDoctor ? ` · ${d.headDoctor}` : ''}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-10 text-center text-sm text-[#64748B]">
                  No departments created yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Roles Tab */}
      {tab === 'roles' && isAdmin && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-right">Assign Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-medium text-[#0F172A]">{u.displayName}</td>
                    <td className="py-3 px-4 text-[#475569]">{u.email}</td>
                    <td className="py-3 px-4 capitalize text-xs font-semibold text-[#1D4ED8]">
                      {u.role}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {u.uid === profile.uid ? (
                        <span className="text-xs text-[#94A3B8]">Current Admin</span>
                      ) : (
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                          className="px-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded-md bg-white"
                        >
                          <option value="patient">Patient Portal</option>
                          <option value="staff">Clinic Staff</option>
                          <option value="admin">Administrator</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Activity Monitor Tab */}
      {tab === 'activity' && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          {activityLogs.length > 0 ? (
            <div className="divide-y divide-[#E2E8F0]">
              {activityLogs.map((log) => (
                <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">{log.action}</p>
                    <p className="text-xs text-[#64748B]">{log.details}</p>
                  </div>
                  <div className="text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                    {log.actorName} · {log.actorRole}
                    {log.entityRef ? ` · ${log.entityRef}` : ''}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-10 text-center text-sm text-[#64748B]">
              No administrative activity logged yet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
