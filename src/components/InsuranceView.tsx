import React, { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Plus, ShieldCheck, X } from 'lucide-react';
import { db, handleFirestoreError, logActivity, OperationType } from '../lib/firebase';
import type { InsuranceRecord, Patient, UserProfile, VerificationStatus } from '../types';

interface InsuranceViewProps {
  profile: UserProfile;
  records: InsuranceRecord[];
  patients: Patient[];
  onRefresh: () => Promise<void>;
}

const VERIFICATION_LABEL: Record<VerificationStatus, { text: string; color: string }> = {
  verified: { text: 'Verified', color: 'text-[#047857]' },
  pending: { text: 'Pending Review', color: 'text-[#B45309]' },
  review_needed: { text: 'Needs Review', color: 'text-[#B91C1C]' },
};

export function InsuranceView({ profile, records, patients, onRefresh }: InsuranceViewProps) {
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [provider, setProvider] = useState('BlueCross BlueShield');
  const [policyNumber, setPolicyNumber] = useState('');
  const [planType, setPlanType] = useState('PPO Standard');
  const [coverageLimit, setCoverageLimit] = useState('200000');
  const [copay, setCopay] = useState('25');
  const [validUntil, setValidUntil] = useState('2027-12-31');

  const isStaffOrAdmin = profile.role === 'admin' || profile.role === 'staff';

  const openModal = () => {
    setPatientId(patients[0]?.id || '');
    setProvider('BlueCross BlueShield');
    setPolicyNumber('');
    setPlanType('PPO Standard');
    setCoverageLimit('200000');
    setCopay('25');
    setValidUntil('2027-12-31');
    setShowModal(true);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) return;

    setSaving(true);
    try {
      await addDoc(collection(db, 'insuranceRecords'), {
        policyNumber: policyNumber.trim().slice(0, 64),
        patientId: patient.id,
        patientName: patient.fullName,
        provider: provider.trim().slice(0, 120),
        planType: planType.trim().slice(0, 80),
        coverageLimit: Math.max(0, Number(coverageLimit) || 0),
        copay: Math.max(0, Number(copay) || 0),
        validUntil,
        verificationStatus: isStaffOrAdmin ? 'pending' : 'pending',
        ownerUid: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: 'Added Insurance Policy',
        entityType: 'insurance',
        entityRef: policyNumber.trim(),
        details: `${provider.trim()} policy saved for ${patient.fullName}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setShowModal(false);
      setNotice(`Insurance policy ${policyNumber.trim()} saved for verification.`);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'insuranceRecords');
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (rec: InsuranceRecord, nextStatus: VerificationStatus) => {
    if (!isStaffOrAdmin) return;
    try {
      await updateDoc(doc(db, 'insuranceRecords', rec.id), {
        verificationStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: 'Updated Insurance Status',
        entityType: 'insurance',
        entityRef: rec.policyNumber,
        details: `Set ${rec.patientName}'s policy to ${nextStatus.replace('_', ' ')}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setNotice(`Policy ${rec.policyNumber} updated to ${VERIFICATION_LABEL[nextStatus].text}.`);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `insuranceRecords/${rec.id}`);
    }
  };

  const verifiedCount = records.filter((r) => r.verificationStatus === 'verified').length;
  const pendingCount = records.filter((r) => r.verificationStatus === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Stored Policies</p>
          <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
            {records.length}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Verified Active</p>
          <p className="font-display text-2xl font-bold text-[#047857] tabular-nums mt-1">
            {verifiedCount}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Pending Verification</p>
          <p className="font-display text-2xl font-bold text-[#B45309] tabular-nums mt-1">
            {pendingCount}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <p className="text-xs text-[#64748B]">
          Demonstration system — store fictional policy identifiers only.
        </p>
        <button
          onClick={openModal}
          disabled={patients.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Policy
        </button>
      </div>

      {notice && (
        <div className="px-4 py-3 text-sm text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg">
          {notice}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Add Insurance Policy
              </h2>
              <button
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="p-2 text-[#64748B] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Patient</label>
                <select
                  required
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.patientCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Provider</label>
                  <input
                    type="text"
                    required
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Plan Type</label>
                  <input
                    type="text"
                    required
                    value={planType}
                    onChange={(e) => setPlanType(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Policy Number
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={64}
                  placeholder="e.g., DEMO-POL-88421"
                  value={policyNumber}
                  onChange={(e) => setPolicyNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    Coverage Limit ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={coverageLimit}
                    onChange={(e) => setCoverageLimit(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Copay ($)</label>
                  <input
                    type="number"
                    min={0}
                    value={copay}
                    onChange={(e) => setCopay(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Valid Until</label>
                  <input
                    type="date"
                    required
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#E2E8F0] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Policy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {records.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-4">Policy #</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Provider & Plan</th>
                  <th className="py-3 px-4 text-right">Limit / Copay</th>
                  <th className="py-3 px-4">Valid Until</th>
                  <th className="py-3 px-4">Verification</th>
                  {isStaffOrAdmin && <th className="py-3 px-4 text-right">Update</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {records.map((rec) => {
                  const statusMeta = VERIFICATION_LABEL[rec.verificationStatus];
                  return (
                    <tr key={rec.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono text-xs text-[#1D4ED8] whitespace-nowrap">
                        {rec.policyNumber}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                        {rec.patientName}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[#0F172A]">{rec.provider}</p>
                        <p className="text-xs text-[#64748B]">{rec.planType}</p>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                        <p className="text-[#0F172A]">${rec.coverageLimit.toLocaleString()}</p>
                        <p className="text-xs text-[#64748B]">${rec.copay} copay</p>
                      </td>
                      <td className="py-3 px-4 text-[#475569] tabular-nums whitespace-nowrap">
                        {rec.validUntil}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${statusMeta.color}`}>
                          {statusMeta.text}
                        </span>
                      </td>
                      {isStaffOrAdmin && (
                        <td className="py-3 px-4 text-right whitespace-nowrap text-xs font-medium space-x-3">
                          {rec.verificationStatus !== 'verified' && (
                            <button
                              onClick={() => handleVerify(rec, 'verified')}
                              className="text-[#047857] hover:underline cursor-pointer"
                            >
                              Verify
                            </button>
                          )}
                          {rec.verificationStatus !== 'review_needed' && (
                            <button
                              onClick={() => handleVerify(rec, 'review_needed')}
                              className="text-[#B91C1C] hover:underline cursor-pointer"
                            >
                              Flag
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <ShieldCheck className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-[#0F172A] mb-1">
              No insurance policies stored yet
            </h3>
            <p className="text-sm text-[#64748B]">
              Add a patient insurance policy to track verification status and copay details.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
