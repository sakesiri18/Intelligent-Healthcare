export type UserRole = 'patient' | 'staff' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  department?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  floor: string;
  phone: string;
  headDoctor?: string;
  description?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  departmentId: string;
  departmentName: string;
  room: string;
  availability: string;
  avatarUrl?: string;
  status: 'active' | 'on_leave';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PatientGender = 'Female' | 'Male' | 'Non-binary' | 'Prefer not to say';

export interface Patient {
  id: string;
  patientCode: string;
  fullName: string;
  age: number;
  gender: PatientGender;
  phone: string;
  email: string;
  address: string;
  department: string;
  status: 'active' | 'archived';
  ownerUid: string;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppointmentStatus = 'scheduled' | 'pending' | 'rescheduled' | 'completed' | 'cancelled';
export type ReminderStatus = 'pending' | 'sent' | 'acknowledged';
export type ReminderChannel = 'SMS' | 'Email' | 'Portal';

export interface Appointment {
  id: string;
  appointmentCode: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  department: string;
  date: string; // YYYY-MM-DD
  time: string;
  reason?: string;
  status: AppointmentStatus;
  reminderStatus: ReminderStatus;
  reminderChannel: ReminderChannel;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type VerificationStatus = 'verified' | 'pending' | 'review_needed';

export interface InsuranceRecord {
  id: string;
  policyNumber: string;
  patientId: string;
  patientName: string;
  provider: string;
  planType: string;
  coverageLimit: number;
  copay: number;
  validUntil: string;
  verificationStatus: VerificationStatus;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BillingStatus = 'paid' | 'pending' | 'overdue' | 'in_review';

export interface BillingRecord {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  department: string;
  serviceDescription: string;
  amount: number;
  insuranceCovered: number;
  patientDue: number;
  issuedDate: string;
  dueDate: string;
  status: BillingStatus;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const DOCUMENT_CATEGORIES = [
  'Registration Forms',
  'Insurance Policies',
  'Billing & Statements',
  'Referrals & Authorizations',
  'Compliance & Consent',
  'General Admin',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export interface AdminDocument {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  category: DocumentCategory;
  summary?: string;
  contentPreview?: string;
  patientName?: string;
  uploadedByName: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ActivityEntityType =
  | 'patient'
  | 'appointment'
  | 'insurance'
  | 'billing'
  | 'document'
  | 'doctor'
  | 'department'
  | 'system'
  | 'user';

export interface ActivityLog {
  id: string;
  action: string;
  entityType: ActivityEntityType;
  entityRef?: string;
  details: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  createdAt?: unknown;
}

export type AppRoute =
  | 'dashboard'
  | 'patients'
  | 'appointments'
  | 'reminders'
  | 'assistant'
  | 'insurance'
  | 'billing'
  | 'documents'
  | 'admin';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sakesiri18@gmail.com';
