import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Database,
  MessageSquareText,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  ActivityLog,
  Appointment,
  AppRoute,
  BillingRecord,
  Patient,
  UserProfile,
} from '../types';

interface DashboardViewProps {
  profile: UserProfile;
  patients: Patient[];
  appointments: Appointment[];
  billing: BillingRecord[];
  activityLogs: ActivityLog[];
  canSeed: boolean;
  seeding: boolean;
  onSeedSampleData: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

const STATUS_COLORS: Record<string, string> = {
  Scheduled: '#1D4ED8',
  Pending: '#D97706',
  Rescheduled: '#0284C7',
  Completed: '#059669',
  Cancelled: '#DC2626',
};

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function DashboardView({
  profile,
  patients,
  appointments,
  billing,
  activityLogs,
  canSeed,
  seeding,
  onSeedSampleData,
  onNavigate,
}: DashboardViewProps) {
  const today = todayIso();
  const todaysAppointments = appointments.filter((a) => a.date === today && a.status !== 'cancelled');
  const pendingAppointments = appointments.filter(
    (a) => a.status === 'pending' || a.status === 'scheduled' || a.status === 'rescheduled'
  );
  const completedAppointments = appointments.filter((a) => a.status === 'completed');

  // Department volume chart data
  const deptCounts = new Map<string, number>();
  for (const p of patients) {
    deptCounts.set(p.department, (deptCounts.get(p.department) || 0) + 1);
  }
  for (const a of appointments) {
    if (!deptCounts.has(a.department)) deptCounts.set(a.department, 0);
  }
  const deptData = Array.from(deptCounts.entries()).map(([name, count]) => ({
    name: name.length > 14 ? `${name.slice(0, 14)}…` : name,
    fullName: name,
    patients: count,
    appointments: appointments.filter((a) => a.department === name).length,
  }));

  // Status breakdown pie data
  const statusMap = [
    { name: 'Scheduled', value: appointments.filter((a) => a.status === 'scheduled').length },
    { name: 'Pending', value: appointments.filter((a) => a.status === 'pending').length },
    { name: 'Rescheduled', value: appointments.filter((a) => a.status === 'rescheduled').length },
    { name: 'Completed', value: completedAppointments.length },
    { name: 'Cancelled', value: appointments.filter((a) => a.status === 'cancelled').length },
  ].filter((d) => d.value > 0);

  const outstandingBalance = billing
    .filter((b) => b.status === 'pending' || b.status === 'overdue')
    .reduce((sum, b) => sum + b.patientDue, 0);

  const isEmpty = patients.length === 0 && appointments.length === 0;

  return (
    <div className="space-y-6">
      {/* Admin One-Time Demo Seed Banner */}
      {canSeed && isEmpty && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Ready to populate your sample hospital workspace?
            </h2>
            <p className="text-sm text-[#475569] mt-1">
              Load fictional departments, physicians, patients, appointments, insurance policies, billing invoices, and documents to explore MediAdmin AI immediately.
            </p>
          </div>
          <button
            onClick={onSeedSampleData}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Loading Sample Data...' : 'Load Sample Hospital Data'}
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Registered Patients',
            value: patients.length,
            detail: `${patients.filter((p) => p.status === 'active').length} active records`,
            icon: Users,
            route: 'patients' as AppRoute,
          },
          {
            label: "Today's Appointments",
            value: todaysAppointments.length,
            detail: today,
            icon: CalendarClock,
            route: 'appointments' as AppRoute,
          },
          {
            label: 'Pending Appointments',
            value: pendingAppointments.length,
            detail: 'Scheduled, pending, or rescheduled',
            icon: CalendarCheck,
            route: 'appointments' as AppRoute,
          },
          {
            label: 'Completed Appointments',
            value: completedAppointments.length,
            detail: `$${outstandingBalance.toLocaleString()} open balance`,
            icon: CheckCircle2,
            route: 'billing' as AppRoute,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              onClick={() => onNavigate(kpi.route)}
              className="text-left bg-white border border-[#E2E8F0] hover:border-[#93C5FD] rounded-xl p-5 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-[#64748B]">{kpi.label}</span>
                <Icon className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              </div>
              <p className="font-display text-3xl font-bold text-[#0F172A] tabular-nums">
                {kpi.value}
              </p>
              <p className="text-xs text-[#64748B] mt-2 flex items-center justify-between">
                <span className="tabular-nums truncate">{kpi.detail}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#1D4ED8] transition-colors shrink-0 ml-2" />
              </p>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Department Activity Overview
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Registered patients and scheduled appointments by department
              </p>
            </div>
          </div>
          {deptData.length > 0 ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="patients" name="Patients" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="appointments" name="Appointments" fill="#93C5FD" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[260px] flex items-center justify-center text-sm text-[#64748B]">
              Department metrics will appear once patients or appointments are added.
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Appointment Status Mix
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5 mb-4">Current distribution across visits</p>
          {statusMap.length > 0 ? (
            <>
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusMap}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {statusMap.map((entry) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#64748B'} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-auto space-y-2 pt-3 border-t border-[#E2E8F0]">
                {statusMap.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="text-[#475569]">{item.name}</span>
                    <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-[#64748B] text-center">
              Book an appointment to view status analytics.
            </div>
          )}
        </div>
      </div>

      {/* Bottom Split: Quick Actions + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-[#0F172A] mb-1">
            Quick Actions
          </h2>
          <p className="text-xs text-[#64748B] mb-5">Common daily administrative workflows</p>
          <div className="space-y-2.5">
            {[
              { label: 'Register a New Patient', desc: 'Auto-generate ID & assign department', route: 'patients' as AppRoute, icon: UserPlus },
              { label: 'Book or Reschedule Appointment', desc: 'Choose doctor, date, and reminder channel', route: 'appointments' as AppRoute, icon: CalendarCheck },
              { label: 'Ask AI Administrative Assistant', desc: 'Help with forms, billing, or scheduling', route: 'assistant' as AppRoute, icon: MessageSquareText },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.label}
                  onClick={() => onNavigate(action.route)}
                  className="w-full flex items-center gap-3.5 p-3.5 border border-[#E2E8F0] hover:border-[#93C5FD] hover:bg-[#F8FAFC] rounded-lg transition-colors text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{action.label}</p>
                    <p className="text-xs text-[#64748B] truncate">{action.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Recent Activities
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {profile.role === 'patient'
                  ? 'Your latest appointments and patient registrations'
                  : 'Administrative audit stream across MediAdmin AI'}
              </p>
            </div>
            {(profile.role === 'admin' || profile.role === 'staff') && (
              <button
                onClick={() => onNavigate('admin')}
                className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
              >
                View Admin Log
              </button>
            )}
          </div>

          {activityLogs.length > 0 ? (
            <div className="divide-y divide-[#E2E8F0]">
              {activityLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{log.action}</p>
                    <p className="text-xs text-[#64748B] truncate">
                      {log.details}
                    </p>
                  </div>
                  <div className="text-xs text-[#64748B] whitespace-nowrap shrink-0 tabular-nums">
                    {log.actorName} {log.entityRef ? `· ${log.entityRef}` : ''}
                  </div>
                </div>
              ))}
            </div>
          ) : appointments.length > 0 ? (
            <div className="divide-y divide-[#E2E8F0]">
              {appointments.slice(0, 5).map((apt) => (
                <div key={apt.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {apt.doctorName} · {apt.department}
                    </p>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {apt.appointmentCode} · {apt.date} at {apt.time}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#475569] capitalize shrink-0">
                    {apt.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-[#64748B]">
              No recent activity recorded yet. Register a patient or book an appointment to get started.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
