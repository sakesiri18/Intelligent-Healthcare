import React, { useState } from 'react';
import {
  BellRing,
  CalendarDays,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { AppRoute, UserProfile } from '../types';

interface WorkspaceShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  profile: UserProfile;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppRoute; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'patients', label: 'Patients', icon: UserPlus },
  { id: 'appointments', label: 'Appointments', icon: CalendarDays },
  { id: 'reminders', label: 'Reminders', icon: BellRing },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
  { id: 'insurance', label: 'Insurance', icon: ShieldCheck },
  { id: 'billing', label: 'Billing', icon: Receipt },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'admin', label: 'Admin Panel', icon: SlidersHorizontal, adminOnly: true },
];

const ROUTE_TITLES: Record<AppRoute, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Overview of patients, appointments, and recent activity' },
  patients: { title: 'Patient Registration', subtitle: 'Register new patients with auto-generated Patient IDs' },
  appointments: { title: 'Appointment Management', subtitle: 'Book, reschedule, cancel, and track visit statuses' },
  reminders: { title: 'Appointment Reminders', subtitle: 'Upcoming visit notifications and confirmation tracking' },
  assistant: { title: 'AI Healthcare Assistant', subtitle: 'Administrative guidance for registration, booking, and billing' },
  insurance: { title: 'Insurance Management', subtitle: 'Provider policies, coverage limits, and verification status' },
  billing: { title: 'Billing Management', subtitle: 'Invoices, coverage balances, and billing inquiry support' },
  documents: { title: 'Document Management', subtitle: 'Upload, categorize, and organize administrative files' },
  admin: { title: 'Admin Panel', subtitle: 'Manage departments, doctors, staff roles, and activity logs' },
};

const ROLE_LABELS: Record<UserProfile['role'], string> = {
  admin: 'Administrator',
  staff: 'Clinic Staff',
  patient: 'Patient Portal',
};

export function WorkspaceShell({
  activeRoute,
  onNavigate,
  profile,
  onSignOut,
  children,
}: WorkspaceShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.adminOnly || profile.role === 'admin' || profile.role === 'staff'
  );

  const meta = ROUTE_TITLES[activeRoute];

  const handleNavClick = (id: AppRoute) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 bg-white border-r border-[#E2E8F0] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center border-b border-[#E2E8F0]">
          <BrandLogo compact onClick={() => handleNavClick('dashboard')} />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E8F0]">
          <div className="flex items-center gap-3 mb-3">
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-[#E2E8F0] shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center text-sm font-semibold shrink-0">
                {profile.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#0F172A] truncate">{profile.displayName}</p>
              <p className="text-xs text-[#64748B] truncate">{ROLE_LABELS[profile.role]}</p>
            </div>
          </div>
          <button
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[264px] max-w-[82vw] bg-white h-full border-r border-[#E2E8F0] flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E8F0]">
              <BrandLogo compact onClick={() => handleNavClick('dashboard')} />
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-[#475569] hover:text-[#0F172A] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E2E8F0]">
              <button
                onClick={onSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium text-[#475569] border border-[#E2E8F0] rounded-lg cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#475569] hover:text-[#0F172A] rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-semibold text-[#0F172A] truncate leading-tight">
                {meta.title}
              </h1>
              <p className="hidden sm:block text-xs text-[#64748B] truncate">{meta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-[#64748B] whitespace-nowrap">
              {ROLE_LABELS[profile.role]}
            </span>
            <button
              onClick={() => handleNavClick('assistant')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              Ask Assistant
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto animate-view-enter">
          {children}
        </main>
      </div>
    </div>
  );
}
