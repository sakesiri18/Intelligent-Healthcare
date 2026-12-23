import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { Plus, RefreshCw, Search, Trash2, UserPlus, X } from 'lucide-react';
import {
  db,
  generateCode,
  handleFirestoreError,
  logActivity,
  OperationType,
} from '../lib/firebase';
import type { Department, Patient, PatientGender, UserProfile } from '../types';

interface PatientsViewProps {
  profile: UserProfile;
  patients: Patient[];
  departments: Department[];
  onRefresh: () => Promise<void>;
}

const DEFAULT_DEPARTMENTS = ['Cardiology', 'Neurology & Family Care', 'Pediatrics', 'Orthopedics', 'General Medicine'];
const GENDERS: PatientGender[] = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];

export function PatientsView({ profile, patients, departments, onRefresh }: PatientsViewProps) {
  const deptOptions = useMemo(() => {
    const names = departments.map((d) => d.name);
    return names.length > 0 ? names : DEFAULT_DEPARTMENTS;
  }, [departments]);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [patientCode, setPatientCode] = useState(() => generateCode('PAT'));
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<PatientGender>('Female');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [department, setDepartment] = useState(deptOptions[0]);

  const resetForm = () => {
    setPatientCode(generateCode('PAT'));
    setFullName('');
    setAge('');
    setGender('Female');
    setPhone('');
    setEmail('');
    setAddress('');
    setDepartment(deptOptions[0]);
    setEditing(null);
    setErrorMsg(null);
  };

  const openCreate = () => {
    resetForm();
    setShowForm(true);
    setSuccessMsg(null);
  };

  const openEdit = (p: Patient) => {
    setEditing(p);
    setPatientCode(p.patientCode);
    setFullName(p.fullName);
    setAge(String(p.age));
    setGender(p.gender);
    setPhone(p.phone);
    setEmail(p.email);
    setAddress(p.address);
    setDepartment(p.department);
    setShowForm(true);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsedAge = parseInt(age, 10);
    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Please enter the patient’s full name.');
      return;
    }
    if (Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 130) {
      setErrorMsg('Please enter a valid age between 0 and 130.');
      return;
    }
    if (!phone.trim() || phone.trim().length < 5) {
      setErrorMsg('Please enter a valid phone number.');
      return;
    }
    if (!email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!address.trim() || address.trim().length < 3) {
      setErrorMsg('Please enter a mailing address.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateDoc(doc(db, 'patients', editing.id), {
          fullName: fullName.trim().slice(0, 120),
          age: parsedAge,
          gender,
          phone: phone.trim().slice(0, 40),
          email: email.trim().slice(0, 180),
          address: address.trim().slice(0, 300),
          department,
          updatedAt: serverTimestamp(),
        });
        await logActivity({
          action: 'Updated Patient Record',
          entityType: 'patient',
          entityRef: editing.patientCode,
          details: `Updated registration profile for ${fullName.trim()} (${department}).`,
          actorUid: profile.uid,
          actorName: profile.displayName,
          actorRole: profile.role,
        });
        setSuccessMsg(`Updated record for ${fullName.trim()} (${editing.patientCode}).`);
      } else {
        await addDoc(collection(db, 'patients'), {
          patientCode,
          fullName: fullName.trim().slice(0, 120),
          age: parsedAge,
          gender,
          phone: phone.trim().slice(0, 40),
          email: email.trim().slice(0, 180),
          address: address.trim().slice(0, 300),
          department,
          status: 'active',
          ownerUid: profile.uid,
          isDemo: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity({
          action: 'Registered New Patient',
          entityType: 'patient',
          entityRef: patientCode,
          details: `Registered ${fullName.trim()} in ${department}.`,
          actorUid: profile.uid,
          actorName: profile.displayName,
          actorRole: profile.role,
        });
        setSuccessMsg(`Patient ${fullName.trim()} registered with ID ${patientCode}.`);
      }
      setShowForm(false);
      resetForm();
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'patients');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Patient) => {
    if (profile.role !== 'admin') return;
    try {
      await deleteDoc(doc(db, 'patients', p.id));
      await logActivity({
        action: 'Deleted Patient Record',
        entityType: 'patient',
        entityRef: p.patientCode,
        details: `Removed patient record for ${p.fullName}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `patients/${p.id}`);
    }
  };

  const filtered = patients.filter((p) => {
    const matchesDept = deptFilter === 'All' || p.department === deptFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.fullName.toLowerCase().includes(q) ||
      p.patientCode.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q);
    return matchesDept && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, Patient ID, phone, or email..."
            className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>

        <div className="flex items-center gap-3">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filter by department"
            className="px-3 py-2.5 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="All">All Departments</option>
            {deptOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Register Patient
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="px-4 py-3 text-sm text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg">
          {successMsg}
        </div>
      )}

      {/* Registration Modal / Form Drawer */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  {editing ? 'Edit Patient Record' : 'New Patient Registration'}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Use fictional data for demonstration records.
                </p>
              </div>
              <button
                onClick={() => setShowForm(false)}
                aria-label="Close form"
                className="p-2 text-[#64748B] hover:text-[#0F172A] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <p className="mb-4 text-sm text-[#B91C1C]" role="alert">
                {errorMsg}
              </p>
            )}

            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 flex items-center gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    Patient ID (auto-generated)
                  </label>
                  <input
                    type="text"
                    value={patientCode}
                    readOnly
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[#0F172A]"
                  />
                </div>
                {!editing && (
                  <button
                    type="button"
                    onClick={() => setPatientCode(generateCode('PAT'))}
                    className="mt-5 px-3 py-2 text-xs font-medium text-[#475569] border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Regenerate
                  </button>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#475569] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Jordan Patel"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Age</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={130}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g., 34"
                  className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as PatientGender)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white focus:outline-none focus:border-[#1D4ED8]"
                >
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="555-019-2834"
                  className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  maxLength={180}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="patient.demo@example.org"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#475569] mb-1">Address</label>
                <input
                  type="text"
                  required
                  maxLength={300}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street address, city, apartment"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Medical Department
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white focus:outline-none focus:border-[#1D4ED8]"
                >
                  {deptOptions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Register Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-4">Patient ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Age / Gender</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-[#1D4ED8] tabular-nums whitespace-nowrap">
                      {p.patientCode}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0F172A]">{p.fullName}</p>
                      <p className="text-xs text-[#64748B] truncate max-w-[220px]">{p.address}</p>
                    </td>
                    <td className="py-3 px-4 text-[#475569] tabular-nums whitespace-nowrap">
                      {p.age} · {p.gender}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#0F172A] text-xs tabular-nums">{p.phone}</p>
                      <p className="text-xs text-[#64748B] truncate max-w-[200px]">{p.email}</p>
                    </td>
                    <td className="py-3 px-4 text-[#475569] whitespace-nowrap">{p.department}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEdit(p)}
                        className="text-xs font-medium text-[#1D4ED8] hover:underline mr-3 cursor-pointer"
                      >
                        Edit
                      </button>
                      {profile.role === 'admin' && (
                        <button
                          onClick={() => handleDelete(p)}
                          aria-label={`Delete ${p.fullName}`}
                          className="inline-flex items-center text-[#64748B] hover:text-[#B91C1C] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <UserPlus className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-[#0F172A] mb-1">
              {patients.length === 0 ? 'No patients registered yet' : 'No matching patients'}
            </h3>
            <p className="text-sm text-[#64748B] mb-5">
              {patients.length === 0
                ? 'Add your first patient record with an automatically generated Patient ID.'
                : 'Try clearing your search or selecting a different department.'}
            </p>
            {patients.length === 0 && (
              <button
                onClick={openCreate}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
              >
                Register First Patient
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
