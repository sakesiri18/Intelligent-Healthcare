import React, { useMemo, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { CalendarPlus, Check, Clock, X } from 'lucide-react';
import {
  db,
  generateCode,
  handleFirestoreError,
  logActivity,
  OperationType,
} from '../lib/firebase';
import type {
  Appointment,
  AppointmentStatus,
  Department,
  Doctor,
  Patient,
  ReminderChannel,
  UserProfile,
} from '../types';

interface AppointmentsViewProps {
  profile: UserProfile;
  appointments: Appointment[];
  patients: Patient[];
  doctors: Doctor[];
  departments: Department[];
  onRefresh: () => Promise<void>;
}

const TIME_SLOTS = [
  '08:30 AM',
  '09:00 AM',
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '01:00 PM',
  '01:30 PM',
  '02:15 PM',
  '03:00 PM',
  '03:30 PM',
  '04:15 PM',
];

const STATUS_TABS: Array<'all' | AppointmentStatus> = [
  'all',
  'scheduled',
  'pending',
  'rescheduled',
  'completed',
  'cancelled',
];

const STATUS_LABEL_STYLE: Record<AppointmentStatus, string> = {
  scheduled: 'text-[#1D4ED8]',
  pending: 'text-[#B45309]',
  rescheduled: 'text-[#0369A1]',
  completed: 'text-[#047857]',
  cancelled: 'text-[#B91C1C]',
};

function defaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function AppointmentsView({
  profile,
  appointments,
  patients,
  doctors,
  departments,
  onRefresh,
}: AppointmentsViewProps) {
  const [filter, setFilter] = useState<'all' | AppointmentStatus>('all');
  const [showBookModal, setShowBookModal] = useState(false);
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const deptList = useMemo(() => {
    if (departments.length > 0) return departments.map((d) => d.name);
    const unique = Array.from(new Set(doctors.map((d) => d.departmentName)));
    return unique.length > 0 ? unique : ['Cardiology', 'Neurology & Family Care', 'Pediatrics', 'Orthopedics'];
  }, [departments, doctors]);

  const [selectedPatientId, setSelectedPatientId] = useState(patients[0]?.id || '');
  const [selectedDept, setSelectedDept] = useState(deptList[0] || '');
  const [selectedDoctorId, setSelectedDoctorId] = useState(doctors[0]?.id || '');
  const [date, setDate] = useState(defaultDate());
  const [time, setTime] = useState(TIME_SLOTS[2]);
  const [reason, setReason] = useState('');
  const [channel, setChannel] = useState<ReminderChannel>('SMS');

  const [reschedDate, setReschedDate] = useState(defaultDate());
  const [reschedTime, setReschedTime] = useState(TIME_SLOTS[4]);

  const doctorsInDept = useMemo(() => {
    const matches = doctors.filter((d) => d.departmentName === selectedDept);
    return matches.length > 0 ? matches : doctors;
  }, [doctors, selectedDept]);

  const openBook = () => {
    setSelectedPatientId(patients[0]?.id || '');
    setSelectedDept(deptList[0] || 'Cardiology');
    setSelectedDoctorId(doctors[0]?.id || '');
    setDate(defaultDate());
    setTime(TIME_SLOTS[2]);
    setReason('');
    setChannel('SMS');
    setShowBookModal(true);
    setFeedback(null);
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const patient = patients.find((p) => p.id === selectedPatientId);
    const doctor = doctorsInDept.find((d) => d.id === selectedDoctorId) || doctorsInDept[0];
    if (!patient) return;

    setSaving(true);
    try {
      const code = generateCode('APT');
      await addDoc(collection(db, 'appointments'), {
        appointmentCode: code,
        patientId: patient.id,
        patientName: patient.fullName,
        doctorId: doctor ? doctor.id : 'doc-general',
        doctorName: doctor ? doctor.name : 'Assigned Clinic Physician',
        department: selectedDept,
        date,
        time,
        reason: reason.trim().slice(0, 300) || 'Scheduled outpatient visit',
        status: 'scheduled',
        reminderStatus: 'pending',
        reminderChannel: channel,
        ownerUid: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: 'Booked Appointment',
        entityType: 'appointment',
        entityRef: code,
        details: `${patient.fullName} with ${doctor ? doctor.name : selectedDept} on ${date} at ${time}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setShowBookModal(false);
      setFeedback(`Appointment ${code} booked for ${patient.fullName}.`);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'appointments');
    } finally {
      setSaving(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduling) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'appointments', rescheduling.id), {
        date: reschedDate,
        time: reschedTime,
        status: 'rescheduled',
        reminderStatus: 'pending',
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: 'Rescheduled Appointment',
        entityType: 'appointment',
        entityRef: rescheduling.appointmentCode,
        details: `Moved to ${reschedDate} at ${reschedTime}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setFeedback(`Appointment ${rescheduling.appointmentCode} rescheduled to ${reschedDate} at ${reschedTime}.`);
      setRescheduling(null);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `appointments/${rescheduling.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    try {
      await updateDoc(doc(db, 'appointments', apt.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: `Appointment ${nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}`,
        entityType: 'appointment',
        entityRef: apt.appointmentCode,
        details: `Marked ${apt.patientName}'s visit as ${nextStatus}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setFeedback(`Appointment ${apt.appointmentCode} marked as ${nextStatus}.`);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `appointments/${apt.id}`);
    }
  };

  const filtered = appointments.filter((a) => filter === 'all' || a.status === filter);
  const canComplete = profile.role === 'admin' || profile.role === 'staff';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Segmented filter tabs (interactive controls) */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-lg">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button
          onClick={openBook}
          disabled={patients.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4" />
          Book Appointment
        </button>
      </div>

      {patients.length === 0 && (
        <div className="px-4 py-3 text-sm text-[#475569] bg-white border border-[#E2E8F0] rounded-lg">
          Register at least one patient in the Patients section before booking an appointment.
        </div>
      )}

      {feedback && (
        <div className="px-4 py-3 text-sm text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg">
          {feedback}
        </div>
      )}

      {/* Book Appointment Modal */}
      {showBookModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Book Appointment
              </h2>
              <button
                onClick={() => setShowBookModal(false)}
                aria-label="Close modal"
                className="p-2 text-[#64748B] hover:text-[#0F172A] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleBook} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Patient</label>
                <select
                  required
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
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
                  <label className="block text-xs font-medium text-[#475569] mb-1">Department</label>
                  <select
                    value={selectedDept}
                    onChange={(e) => setSelectedDept(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
                  >
                    {deptList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Doctor</label>
                  <select
                    value={selectedDoctorId}
                    onChange={(e) => setSelectedDoctorId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
                  >
                    {doctorsInDept.length > 0 ? (
                      doctorsInDept.map((dr) => (
                        <option key={dr.id} value={dr.id}>
                          {dr.name}
                        </option>
                      ))
                    ) : (
                      <option value="doc-general">Assigned Physician</option>
                    )}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Time</label>
                  <select
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg bg-white"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Reminder Channel
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as ReminderChannel)}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
                >
                  <option value="SMS">SMS</option>
                  <option value="Email">Email</option>
                  <option value="Portal">Portal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  Administrative Visit Reason
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Annual check-in, referral paperwork"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowBookModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#E2E8F0] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {saving ? 'Booking...' : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduling && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Reschedule {rescheduling.appointmentCode}
              </h2>
              <button
                onClick={() => setRescheduling(null)}
                aria-label="Close reschedule dialog"
                className="p-2 text-[#64748B] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#475569] mb-4">
              {rescheduling.patientName} · {rescheduling.doctorName}
            </p>
            <form onSubmit={handleReschedule} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">New Date</label>
                <input
                  type="date"
                  required
                  value={reschedDate}
                  onChange={(e) => setReschedDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">New Time</label>
                <select
                  value={reschedTime}
                  onChange={(e) => setReschedTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm tabular-nums border border-[#E2E8F0] rounded-lg bg-white"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setRescheduling(null)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] border border-[#E2E8F0] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
                >
                  {saving ? 'Updating...' : 'Save New Time'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Appointments Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-4">Ref</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor & Department</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {filtered.map((apt) => {
                  const locked =
                    (apt.status === 'completed' || apt.status === 'cancelled') &&
                    profile.role !== 'admin';
                  return (
                    <tr key={apt.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-medium text-[#1D4ED8] tabular-nums whitespace-nowrap">
                        {apt.appointmentCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0F172A]">{apt.patientName}</p>
                        {apt.reason && (
                          <p className="text-xs text-[#64748B] truncate max-w-[220px]">
                            {apt.reason}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-[#0F172A]">{apt.doctorName}</p>
                        <p className="text-xs text-[#64748B]">{apt.department}</p>
                      </td>
                      <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                        <p className="text-[#0F172A]">{apt.date}</p>
                        <p className="text-xs text-[#64748B]">{apt.time}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold capitalize ${STATUS_LABEL_STYLE[apt.status]}`}>
                          {apt.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {!locked ? (
                          <div className="inline-flex items-center gap-3 text-xs font-medium">
                            <button
                              onClick={() => {
                                setRescheduling(apt);
                                setReschedDate(apt.date);
                                setReschedTime(apt.time);
                              }}
                              className="text-[#1D4ED8] hover:underline cursor-pointer"
                            >
                              Reschedule
                            </button>
                            {canComplete && apt.status !== 'completed' && (
                              <button
                                onClick={() => handleStatusChange(apt, 'completed')}
                                className="inline-flex items-center gap-1 text-[#047857] hover:underline cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Complete
                              </button>
                            )}
                            {apt.status !== 'cancelled' && (
                              <button
                                onClick={() => handleStatusChange(apt, 'cancelled')}
                                className="text-[#B91C1C] hover:underline cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">Closed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Clock className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-[#0F172A] mb-1">
              No appointments in this view
            </h3>
            <p className="text-sm text-[#64748B]">
              Book a new appointment or switch the status filter above.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
