import { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  FileText,
  Lock,
  MessageSquareText,
  Receipt,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { DOCTOR_AVATARS, HERO_ATRIUM_IMG } from '../lib/seedData';

interface LandingPageProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

const CAPABILITIES = [
  {
    icon: UserPlus,
    title: 'Patient Registration',
    desc: 'Capture demographics, contact info, and department assignment with automatically generated Patient IDs stored securely.',
  },
  {
    icon: CalendarCheck,
    title: 'Appointment Scheduling',
    desc: 'Book, reschedule, cancel, and track upcoming visits across doctors and departments with built-in reminder tracking.',
  },
  {
    icon: MessageSquareText,
    title: 'AI Administrative Assistant',
    desc: 'Instant answers to registration steps, hospital services, and billing procedures — strictly administrative with zero medical advice.',
  },
  {
    icon: ShieldCheck,
    title: 'Insurance Verification',
    desc: 'Store provider details, plan types, copay schedules, and verification statuses for faster front-desk intake.',
  },
  {
    icon: Receipt,
    title: 'Billing & Statements',
    desc: 'Monitor invoices, insurance coverage offsets, patient balances, overdue accounts, and billing review requests.',
  },
  {
    icon: FileText,
    title: 'Document Organization',
    desc: 'Upload administrative records and automatically classify them into structured folders with concise summaries.',
  },
];

const DOCTORS_PREVIEW = [
  {
    name: 'Dr. David Miller',
    role: 'Cardiology · Suite 304',
    schedule: 'Mon–Thu, 08:30–16:30',
    img: DOCTOR_AVATARS.cardio,
  },
  {
    name: 'Dr. Sarah Jenkins',
    role: 'Neurology & Family Care · Suite 412',
    schedule: 'Mon–Fri, 09:00–17:00',
    img: DOCTOR_AVATARS.neuro,
  },
  {
    name: 'Dr. Alex Wright',
    role: 'Pediatrics · Suite 208',
    schedule: 'Tue–Sat, 09:00–16:00',
    img: DOCTOR_AVATARS.peds,
  },
];

export function LandingPage({ onSignIn, signingIn, authError }: LandingPageProps) {
  const [heroFailed, setHeroFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="shrink-0">
            <BrandLogo />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
            <a href="#features" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#departments" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
              Medical Team
            </a>
            <a href="#security" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
              Privacy
            </a>
            <a href="#workflow" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
          </nav>

          <button
            onClick={onSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="max-w-[1200px] mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-[#1D4ED8] mb-3">
                Smarter Healthcare Administration with AI
              </p>
              <h1 className="font-display text-[clamp(2.25rem,4vw,3.4rem)] font-bold tracking-tight leading-[1.1] text-[#0F172A] balance-text mb-5">
                Automate routine hospital administration in one calm workspace.
              </h1>
              <p className="text-[16px] leading-[1.65] text-[#475569] max-w-xl mb-8">
                MediAdmin AI connects patient registration, appointment scheduling, insurance verification, billing tracking, document filing, and an administrative AI assistant with role-based access control.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {signingIn ? 'Connecting Google Account...' : 'Sign in with Google'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#features"
                  className="inline-flex items-center px-5 py-3 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap"
                >
                  Explore Modules
                </a>
              </div>

              {authError && (
                <div
                  className="mt-4 max-w-xl px-4 py-3 text-sm leading-relaxed text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg select-text"
                  role="alert"
                >
                  {authError}
                </div>
              )}

              <p className="mt-6 text-xs text-[#64748B]">
                Demonstration environment uses fictional patient records · Protected by Google Sign-In and role-based permissions.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative w-full h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#EFF6FF]">
                {!heroFailed ? (
                  <img
                    src={HERO_ATRIUM_IMG}
                    alt="Modern bright white and blue hospital reception atrium"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] p-10 text-center">
                    <div>
                      <BrandLogo />
                      <p className="mt-3 text-sm text-[#475569]">Intelligent Healthcare Operations Hub</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width 4-column summary strip directly below hero split */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[#E2E8F0] bg-white rounded-xl overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
            {[
              { label: 'Core Modules', value: '8', detail: 'Unified staff & patient workflows' },
              { label: 'Medical Departments', value: '4+', detail: 'Configurable in Admin Panel' },
              { label: 'Access Control', value: '3 Roles', detail: 'Admin, Staff, and Patient' },
              { label: 'AI Scope', value: 'Admin Only', detail: 'No diagnosis or prescribing' },
            ].map((item) => (
              <div key={item.label} className="p-6">
                <p className="text-xs font-medium text-[#64748B]">{item.label}</p>
                <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                  {item.value}
                </p>
                <p className="text-xs text-[#64748B] mt-1">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities Grid */}
        <section id="features" className="bg-white border-t border-b border-[#E2E8F0] py-16 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-medium text-[#1D4ED8] mb-2">Integrated Platform</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F172A] balance-text">
                Everything front-desk teams need to cut manual paperwork
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div key={cap.title} className="border-t border-[#E2E8F0] pt-6">
                    <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center mb-4">
                      <Icon className="w-[18px] h-[18px]" />
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#0F172A] mb-2">
                      {cap.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#475569]">{cap.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Workflow Steps */}
        <section id="workflow" className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-[#1D4ED8] mb-2">Simple Workflow</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F172A] balance-text mb-4">
                Built for beginners and busy clinic administrators
              </h2>
              <p className="text-sm leading-relaxed text-[#475569]">
                Sign in securely to load fictional sample hospital records with one click, register patients with auto-generated IDs, manage schedules, and ask the AI assistant administrative questions anytime.
              </p>
            </div>
            <div className="lg:col-span-7 divide-y divide-[#E2E8F0] border-t border-b border-[#E2E8F0]">
              {[
                {
                  step: '01. Secure Sign-In & Role Setup',
                  desc: 'Authenticate with Google. Administrators unlock the full Admin Panel to manage departments, physicians, roles, and audit activity.',
                },
                {
                  step: '02. Register & Schedule',
                  desc: 'Create patient profiles with automatic Patient ID generation and book appointments with instant reminder status tracking.',
                },
                {
                  step: '03. Verify Insurance & Track Billing',
                  desc: 'Record policy providers, verify coverage status, review pending invoices, and organize uploaded administrative forms.',
                },
              ].map((row) => (
                <div key={row.step} className="py-5">
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">{row.step}</h3>
                  <p className="text-sm text-[#475569] mt-1 leading-relaxed">{row.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Medical Team Preview */}
        <section id="departments" className="bg-white border-t border-b border-[#E2E8F0] py-16 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-sm font-medium text-[#1D4ED8] mb-2">Sample Directory</p>
                <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]">
                  Physicians ready for scheduling
                </h2>
              </div>
              <p className="text-xs text-[#64748B]">Fictional demonstration directory</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {DOCTORS_PREVIEW.map((dr) => (
                <div key={dr.name} className="border border-[#E2E8F0] rounded-xl overflow-hidden bg-[#F8FAFC]">
                  <div className="aspect-square bg-[#E2E8F0] overflow-hidden">
                    <img
                      src={dr.img}
                      alt={dr.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="p-5 bg-white border-t border-[#E2E8F0]">
                    <h3 className="font-display text-base font-semibold text-[#0F172A]">{dr.name}</h3>
                    <p className="text-sm text-[#475569] mt-0.5">{dr.role}</p>
                    <p className="text-xs text-[#64748B] mt-2 tabular-nums">{dr.schedule}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Security & Privacy */}
        <section id="security" className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#1D4ED8] mb-2">
                <Lock className="w-4 h-4" />
                Privacy and Data Protection
              </div>
              <h2 className="font-display text-2xl font-bold text-[#0F172A] mb-3">
                Protected records, server-side AI handling, and strict role boundaries
              </h2>
              <p className="text-sm leading-relaxed text-[#475569]">
                All database reads and writes are validated by strict owner, staff, and administrator security rules. AI assistant requests run exclusively through our server endpoints so credentials never reach the browser, and all demonstration entries use fictional patient data.
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <button
                onClick={onSignIn}
                disabled={signingIn}
                className="px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Enter MediAdmin AI
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>MediAdmin AI · Smarter Healthcare Administration with AI</span>
          <span>Demonstration System · Fictional Patient Data Only</span>
        </div>
      </footer>
    </div>
  );
}
