import React, { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { MessageSquareText, Plus, Receipt, X } from 'lucide-react';
import {
  db,
  generateCode,
  handleFirestoreError,
  logActivity,
  OperationType,
} from '../lib/firebase';
import type { BillingRecord, BillingStatus, Patient, UserProfile } from '../types';

interface BillingViewProps {
  profile: UserProfile;
  records: BillingRecord[];
  patients: Patient[];
  onRefresh: () => Promise<void>;
  onAskBillingAssistant: (question: string) => void;
}

const BILLING_STATUS_LABEL: Record<BillingStatus, { label: string; cls: string }> = {
  paid: { label: 'Paid', cls: 'text-[#047857]' },
  pending: { label: 'Pending', cls: 'text-[#B45309]' },
  overdue: { label: 'Overdue', cls: 'text-[#B91C1C]' },
  in_review: { label: 'In Review', cls: 'text-[#1D4ED8]' },
};

export function BillingView({
  profile,
  records,
  patients,
  onRefresh,
  onAskBillingAssistant,
}: BillingViewProps) {
  const [selected, setSelected] = useState<BillingRecord | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [serviceDesc, setServiceDesc] = useState('');
  const [amount, setAmount] = useState('250');
  const [covered, setCovered] = useState('200');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  });

  const isStaffOrAdmin = profile.role === 'admin' || profile.role === 'staff';

  const totalBilled = records.reduce((s, r) => s + r.amount, 0);
  const totalCovered = records.reduce((s, r) => s + r.insuranceCovered, 0);
  const totalDue = records
    .filter((r) => r.status !== 'paid')
    .reduce((s, r) => s + r.patientDue, 0);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStaffOrAdmin) return;
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) return;

    const totalNum = Math.max(0, Number(amount) || 0);
    const covNum = Math.min(totalNum, Math.max(0, Number(covered) || 0));
    const dueNum = Math.max(0, totalNum - covNum);
    const today = new Date();
    const issuedDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(today.getDate()).padStart(2, '0')}`;
    const invoiceNumber = generateCode('INV');

    setSaving(true);
    try {
      await addDoc(collection(db, 'billingRecords'), {
        invoiceNumber,
        patientId: patient.id,
        patientName: patient.fullName,
        department: patient.department,
        serviceDescription: serviceDesc.trim().slice(0, 240),
        amount: totalNum,
        insuranceCovered: covNum,
        patientDue: dueNum,
        issuedDate,
        dueDate,
        status: 'pending',
        ownerUid: patient.ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: 'Created Billing Invoice',
        entityType: 'billing',
        entityRef: invoiceNumber,
        details: `Issued $${totalNum.toLocaleString()} invoice for ${patient.fullName}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setShowCreate(false);
      setServiceDesc('');
      setNotice(`Invoice ${invoiceNumber} created for ${patient.fullName}.`);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'billingRecords');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (inv: BillingRecord, nextStatus: BillingStatus) => {
    try {
      await updateDoc(doc(db, 'billingRecords', inv.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: `Invoice Marked ${BILLING_STATUS_LABEL[nextStatus].label}`,
        entityType: 'billing',
        entityRef: inv.invoiceNumber,
        details: `Updated billing status for ${inv.patientName}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setNotice(`Invoice ${inv.invoiceNumber} updated to ${BILLING_STATUS_LABEL[nextStatus].label}.`);
      setSelected(null);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `billingRecords/${inv.id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Financial summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Total Billed</p>
          <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
            ${totalBilled.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Insurance Covered</p>
          <p className="font-display text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">
            ${totalCovered.toLocaleString()}
          </p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <p className="text-xs font-medium text-[#64748B]">Open Patient Balance</p>
          <p className="font-display text-2xl font-bold text-[#B45309] tabular-nums mt-1">
            ${totalDue.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() =>
            onAskBillingAssistant(
              'Can you explain how insurance coverage, copays, and billing review requests work at this hospital?'
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer"
        >
          <MessageSquareText className="w-4 h-4" />
          Billing Inquiry Support
        </button>

        {isStaffOrAdmin && (
          <button
            onClick={() => {
              setPatientId(patients[0]?.id || '');
              setShowCreate(true);
            }}
            disabled={patients.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create Invoice
          </button>
        )}
      </div>

      {notice && (
        <div className="px-4 py-3 text-sm text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg">
          {notice}
        </div>
      )}

      {/* Create Invoice Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">Create Invoice</h2>
              <button
                onClick={() => setShowCreate(false)}
                aria-label="Close modal"
                className="p-2 text-[#64748B] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateInvoice} className="space-y-4">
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
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Service Description
                </label>
                <input
                  type="text"
                  required
                  maxLength={240}
                  value={serviceDesc}
                  onChange={(e) => setServiceDesc(e.target.value)}
                  placeholder="e.g., Outpatient check-in & paperwork coordination"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    Total Amount ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    Insurance ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={covered}
                    onChange={(e) => setCovered(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#E2E8F0] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
                >
                  {saving ? 'Issuing...' : 'Issue Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-xs text-[#1D4ED8]">{selected.invoiceNumber}</p>
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  {selected.patientName}
                </h2>
              </div>
              <button
                onClick={() => setSelected(null)}
                aria-label="Close invoice details"
                className="p-2 text-[#64748B] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-sm text-[#475569] space-y-2 border-t border-b border-[#E2E8F0] py-4">
              <div className="flex justify-between">
                <span>Department</span>
                <span className="text-[#0F172A] font-medium">{selected.department}</span>
              </div>
              <div className="flex justify-between">
                <span>Issued / Due</span>
                <span className="text-[#0F172A] tabular-nums">
                  {selected.issuedDate} / {selected.dueDate}
                </span>
              </div>
              <div className="pt-1">
                <p className="text-xs text-[#64748B] mb-1">Service Description</p>
                <p className="text-[#0F172A]">{selected.serviceDescription}</p>
              </div>
              <div className="flex justify-between pt-2">
                <span>Total Charges</span>
                <span className="font-mono tabular-nums text-[#0F172A]">
                  ${selected.amount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Insurance Covered</span>
                <span className="font-mono tabular-nums text-[#1D4ED8]">
                  -${selected.insuranceCovered.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-[#0F172A] pt-2 border-t border-[#E2E8F0]">
                <span>Patient Balance Due</span>
                <span className="font-mono tabular-nums">
                  ${selected.patientDue.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <button
                onClick={() => {
                  const q = `I have a question about invoice ${selected.invoiceNumber} for ${selected.department} showing a patient balance of $${selected.patientDue}. How can I request an itemized explanation or verify insurance coverage?`;
                  setSelected(null);
                  onAskBillingAssistant(q);
                }}
                className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Ask AI about this invoice
              </button>

              <div className="flex items-center gap-2">
                {selected.status !== 'paid' && !isStaffOrAdmin && (
                  <button
                    onClick={() => handleStatusUpdate(selected, 'in_review')}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
                  >
                    Request Review
                  </button>
                )}
                {isStaffOrAdmin && selected.status !== 'paid' && (
                  <button
                    onClick={() => handleStatusUpdate(selected, 'paid')}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#047857] hover:bg-[#065F46] rounded-lg cursor-pointer"
                  >
                    Mark Paid
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {records.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Patient Due</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {records.map((inv) => {
                  const st = BILLING_STATUS_LABEL[inv.status];
                  return (
                    <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono text-xs text-[#1D4ED8] whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                        {inv.patientName}
                      </td>
                      <td className="py-3 px-4 text-[#475569] max-w-[240px] truncate">
                        {inv.serviceDescription}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                        ${inv.amount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#0F172A] whitespace-nowrap">
                        ${inv.patientDue.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-[#475569] tabular-nums whitespace-nowrap">
                        {inv.dueDate}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${st.cls}`}>{st.label}</span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelected(inv)}
                          className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Receipt className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-[#0F172A] mb-1">
              No billing records available
            </h3>
            <p className="text-sm text-[#64748B]">
              Invoices and payment tracking records will appear here once issued.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
