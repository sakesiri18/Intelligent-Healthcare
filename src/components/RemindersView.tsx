import { useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { BellRing, CheckCheck, Send } from 'lucide-react';
import { db, handleFirestoreError, logActivity, OperationType } from '../lib/firebase';
import type { Appointment, ReminderStatus, UserProfile } from '../types';

interface RemindersViewProps {
  profile: UserProfile;
  appointments: Appointment[];
  onRefresh: () => Promise<void>;
}

const REMINDER_STYLE: Record<ReminderStatus, string> = {
  pending: 'text-[#B45309]',
  sent: 'text-[#1D4ED8]',
  acknowledged: 'text-[#047857]',
};

export function RemindersView({ profile, appointments, onRefresh }: RemindersViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ReminderStatus>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const upcoming = appointments
    .filter((a) => a.status !== 'cancelled' && a.status !== 'completed')
    .filter((a) => statusFilter === 'all' || a.reminderStatus === statusFilter)
    .sort((a, b) => a.date.localeCompare(b.date));

  const updateReminder = async (apt: Appointment, next: ReminderStatus) => {
    setUpdatingId(apt.id);
    setNotice(null);
    try {
      await updateDoc(doc(db, 'appointments', apt.id), {
        reminderStatus: next,
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: `Reminder ${next === 'sent' ? 'Sent' : 'Acknowledged'}`,
        entityType: 'appointment',
        entityRef: apt.appointmentCode,
        details: `${apt.reminderChannel} reminder marked ${next} for ${apt.patientName}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      setNotice(`Reminder for ${apt.patientName} (${apt.appointmentCode}) updated to ${next}.`);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `appointments/${apt.id}`);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-lg">
          {(['all', 'pending', 'sent', 'acknowledged'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                statusFilter === tab ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <p className="text-xs text-[#64748B] tabular-nums">
          {upcoming.length} active upcoming reminder{upcoming.length === 1 ? '' : 's'}
        </p>
      </div>

      {notice && (
        <div className="px-4 py-3 text-sm text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg">
          {notice}
        </div>
      )}

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {upcoming.length > 0 ? (
          <div className="divide-y divide-[#E2E8F0]">
            {upcoming.map((apt) => (
              <div
                key={apt.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-1 tabular-nums">
                    <span className="font-mono font-medium text-[#1D4ED8]">{apt.appointmentCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{apt.date} at {apt.time}</span>
                    <span aria-hidden="true">·</span>
                    <span>Channel: {apt.reminderChannel}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    {apt.patientName} — {apt.doctorName}
                  </h3>
                  <p className="text-sm text-[#475569] mt-0.5">
                    {apt.department}{apt.reason ? ` · ${apt.reason}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span className={`text-xs font-semibold capitalize ${REMINDER_STYLE[apt.reminderStatus]}`}>
                    {apt.reminderStatus}
                  </span>

                  {(profile.role === 'admin' || profile.role === 'staff') && apt.reminderStatus === 'pending' && (
                    <button
                      onClick={() => updateReminder(apt, 'sent')}
                      disabled={updatingId === apt.id}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Reminder
                    </button>
                  )}

                  {apt.reminderStatus !== 'acknowledged' && (
                    <button
                      onClick={() => updateReminder(apt, 'acknowledged')}
                      disabled={updatingId === apt.id}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] border border-[#E2E8F0] hover:bg-white rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center">
            <BellRing className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-[#0F172A] mb-1">
              No upcoming reminders found
            </h3>
            <p className="text-sm text-[#64748B]">
              Active scheduled and rescheduled appointments automatically appear here for reminder follow-up.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
