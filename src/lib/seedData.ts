import {
  doc,
  getDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

function formatDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DOCTOR_AVATARS = {
  cardio: '/src/assets/images/avatar_doctor_cardio_1798026594438.jpg',
  neuro: '/src/assets/images/avatar_doctor_neuro_1798026593544.jpg',
  peds: '/src/assets/images/avatar_doctor_peds_1798026594577.jpg',
  admin: '/src/assets/images/avatar_admin_director_1798026593791.jpg',
};

export const HERO_ATRIUM_IMG = '/src/assets/images/hero_medical_atrium_1798026592371.jpg';

export async function isDemoDataSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'systemConfig', 'demo_seed'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch {
    return false;
  }
}

export async function seedSampleHospitalData(actorUid: string, actorName: string): Promise<void> {
  const alreadySeeded = await isDemoDataSeeded();
  if (alreadySeeded) return;

  const today = formatDateOffset(0);
  const tomorrow = formatDateOffset(1);
  const inTwoDays = formatDateOffset(2);
  const inFourDays = formatDateOffset(4);
  const yesterday = formatDateOffset(-1);
  const lastWeek = formatDateOffset(-6);

  const batch = writeBatch(db);

  // Departments (4)
  const departments = [
    {
      id: 'dept-cardio',
      code: 'CARD',
      name: 'Cardiology',
      floor: 'Floor 3, East Wing',
      phone: '555-0101',
      headDoctor: 'Dr. David Miller',
      description: 'Heart diagnostics, preventive checkups, and outpatient cardiac scheduling.',
    },
    {
      id: 'dept-neuro',
      code: 'NEUR',
      name: 'Neurology & Family Care',
      floor: 'Floor 4, North Wing',
      phone: '555-0102',
      headDoctor: 'Dr. Sarah Jenkins',
      description: 'Neurology consultations, primary family care intake, and follow-up visits.',
    },
    {
      id: 'dept-peds',
      code: 'PED',
      name: 'Pediatrics',
      floor: 'Floor 2, West Wing',
      phone: '555-0103',
      headDoctor: 'Dr. Alex Wright',
      description: 'Child wellness visits, school forms, and family immunization scheduling.',
    },
    {
      id: 'dept-ortho',
      code: 'ORTH',
      name: 'Orthopedics',
      floor: 'Floor 1, South Wing',
      phone: '555-0104',
      headDoctor: 'Dr. Priya Nair',
      description: 'Joint consultations, physical therapy referrals, and mobility imaging coordination.',
    },
  ];

  for (const dept of departments) {
    batch.set(doc(db, 'departments', dept.id), {
      code: dept.code,
      name: dept.name,
      floor: dept.floor,
      phone: dept.phone,
      headDoctor: dept.headDoctor,
      description: dept.description,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Doctors (4)
  const doctors = [
    {
      id: 'doc-miller',
      name: 'Dr. David Miller',
      specialty: 'Cardiologist',
      departmentId: 'dept-cardio',
      departmentName: 'Cardiology',
      room: 'Suite 304',
      availability: 'Mon–Thu, 08:30–16:30',
      avatarUrl: DOCTOR_AVATARS.cardio,
      status: 'active',
    },
    {
      id: 'doc-jenkins',
      name: 'Dr. Sarah Jenkins',
      specialty: 'Neurology & Family Medicine',
      departmentId: 'dept-neuro',
      departmentName: 'Neurology & Family Care',
      room: 'Suite 412',
      availability: 'Mon–Fri, 09:00–17:00',
      avatarUrl: DOCTOR_AVATARS.neuro,
      status: 'active',
    },
    {
      id: 'doc-wright',
      name: 'Dr. Alex Wright',
      specialty: 'Pediatrician',
      departmentId: 'dept-peds',
      departmentName: 'Pediatrics',
      room: 'Suite 208',
      availability: 'Tue–Sat, 09:00–16:00',
      avatarUrl: DOCTOR_AVATARS.peds,
      status: 'active',
    },
    {
      id: 'doc-nair',
      name: 'Dr. Priya Nair',
      specialty: 'Orthopedic Specialist',
      departmentId: 'dept-ortho',
      departmentName: 'Orthopedics',
      room: 'Suite 115',
      availability: 'Mon, Wed, Fri, 08:00–15:30',
      status: 'active',
    },
  ];

  for (const dr of doctors) {
    const { id, ...doctorData } = dr;
    batch.set(doc(db, 'doctors', id), {
      ...doctorData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Fictional demonstration patients (5)
  const patients = [
    {
      id: 'pat-demo-01',
      patientCode: 'PAT-24011A',
      fullName: 'Elena Rostova',
      age: 42,
      gender: 'Female',
      phone: '555-201-8841',
      email: 'elena.rostova.demo@example.org',
      address: '418 Harbor View Ave, Apt 4B',
      department: 'Cardiology',
    },
    {
      id: 'pat-demo-02',
      patientCode: 'PAT-24012B',
      fullName: 'Marcus Holloway',
      age: 35,
      gender: 'Male',
      phone: '555-394-1120',
      email: 'marcus.holloway.demo@example.org',
      address: '92 Oakridge Terrace',
      department: 'Neurology & Family Care',
    },
    {
      id: 'pat-demo-03',
      patientCode: 'PAT-24013C',
      fullName: 'Sophia Chen',
      age: 8,
      gender: 'Female',
      phone: '555-822-4410',
      email: 'parent.chen.demo@example.org',
      address: '1245 Maplewood Lane',
      department: 'Pediatrics',
    },
    {
      id: 'pat-demo-04',
      patientCode: 'PAT-24014D',
      fullName: 'Daniel Okafor',
      age: 57,
      gender: 'Male',
      phone: '555-641-9032',
      email: 'daniel.okafor.demo@example.org',
      address: '710 Cedar Street',
      department: 'Orthopedics',
    },
    {
      id: 'pat-demo-05',
      patientCode: 'PAT-24015E',
      fullName: 'Hannah Alvarez',
      age: 29,
      gender: 'Female',
      phone: '555-773-2509',
      email: 'hannah.alvarez.demo@example.org',
      address: '305 Riverbend Blvd',
      department: 'Cardiology',
    },
  ];

  for (const p of patients) {
    const { id, ...patientData } = p;
    batch.set(doc(db, 'patients', id), {
      ...patientData,
      status: 'active',
      ownerUid: actorUid,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Appointments (6)
  const appointments = [
    {
      id: 'apt-demo-01',
      appointmentCode: 'APT-88101',
      patientId: 'pat-demo-01',
      patientName: 'Elena Rostova',
      doctorId: 'doc-miller',
      doctorName: 'Dr. David Miller',
      department: 'Cardiology',
      date: today,
      time: '09:30 AM',
      reason: 'Annual cardiac wellness check-in',
      status: 'completed',
      reminderStatus: 'acknowledged',
      reminderChannel: 'SMS',
    },
    {
      id: 'apt-demo-02',
      appointmentCode: 'APT-88102',
      patientId: 'pat-demo-02',
      patientName: 'Marcus Holloway',
      doctorId: 'doc-jenkins',
      doctorName: 'Dr. Sarah Jenkins',
      department: 'Neurology & Family Care',
      date: today,
      time: '11:00 AM',
      reason: 'New patient intake and referral review',
      status: 'scheduled',
      reminderStatus: 'sent',
      reminderChannel: 'Email',
    },
    {
      id: 'apt-demo-03',
      appointmentCode: 'APT-88103',
      patientId: 'pat-demo-03',
      patientName: 'Sophia Chen',
      doctorId: 'doc-wright',
      doctorName: 'Dr. Alex Wright',
      department: 'Pediatrics',
      date: today,
      time: '02:15 PM',
      reason: 'School health clearance form completion',
      status: 'pending',
      reminderStatus: 'pending',
      reminderChannel: 'SMS',
    },
    {
      id: 'apt-demo-04',
      appointmentCode: 'APT-88104',
      patientId: 'pat-demo-04',
      patientName: 'Daniel Okafor',
      doctorId: 'doc-nair',
      doctorName: 'Dr. Priya Nair',
      department: 'Orthopedics',
      date: tomorrow,
      time: '10:00 AM',
      reason: 'Follow-up scheduling & imaging paperwork',
      status: 'rescheduled',
      reminderStatus: 'sent',
      reminderChannel: 'Portal',
    },
    {
      id: 'apt-demo-05',
      appointmentCode: 'APT-88105',
      patientId: 'pat-demo-05',
      patientName: 'Hannah Alvarez',
      doctorId: 'doc-miller',
      doctorName: 'Dr. David Miller',
      department: 'Cardiology',
      date: inTwoDays,
      time: '03:30 PM',
      reason: 'Initial outpatient registration consultation',
      status: 'scheduled',
      reminderStatus: 'pending',
      reminderChannel: 'Email',
    },
    {
      id: 'apt-demo-06',
      appointmentCode: 'APT-88106',
      patientId: 'pat-demo-01',
      patientName: 'Elena Rostova',
      doctorId: 'doc-jenkins',
      doctorName: 'Dr. Sarah Jenkins',
      department: 'Neurology & Family Care',
      date: yesterday,
      time: '01:00 PM',
      reason: 'Routine family medicine check-in',
      status: 'completed',
      reminderStatus: 'acknowledged',
      reminderChannel: 'SMS',
    },
  ];

  for (const a of appointments) {
    const { id, ...appointmentData } = a;
    batch.set(doc(db, 'appointments', id), {
      ...appointmentData,
      ownerUid: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Insurance records (4)
  const insuranceRows = [
    {
      id: 'ins-demo-01',
      policyNumber: 'BCBS-9482-1104',
      patientId: 'pat-demo-01',
      patientName: 'Elena Rostova',
      provider: 'BlueCross BlueShield',
      planType: 'PPO Platinum',
      coverageLimit: 250000,
      copay: 25,
      validUntil: '2027-12-31',
      verificationStatus: 'verified',
    },
    {
      id: 'ins-demo-02',
      policyNumber: 'AET-7731-8820',
      patientId: 'pat-demo-02',
      patientName: 'Marcus Holloway',
      provider: 'Aetna Health',
      planType: 'HMO Select',
      coverageLimit: 150000,
      copay: 35,
      validUntil: '2027-06-30',
      verificationStatus: 'pending',
    },
    {
      id: 'ins-demo-03',
      policyNumber: 'UHC-5502-4491',
      patientId: 'pat-demo-03',
      patientName: 'Sophia Chen',
      provider: 'UnitedHealthcare',
      planType: 'Family Choice Plus',
      coverageLimit: 300000,
      copay: 20,
      validUntil: '2027-09-15',
      verificationStatus: 'verified',
    },
    {
      id: 'ins-demo-04',
      policyNumber: 'CIG-1129-3305',
      patientId: 'pat-demo-04',
      patientName: 'Daniel Okafor',
      provider: 'Cigna Healthcare',
      planType: 'Open Access Plus',
      coverageLimit: 180000,
      copay: 40,
      validUntil: '2026-12-31',
      verificationStatus: 'review_needed',
    },
  ];

  for (const ins of insuranceRows) {
    const { id, ...insuranceData } = ins;
    batch.set(doc(db, 'insuranceRecords', id), {
      ...insuranceData,
      ownerUid: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Billing records (4)
  const billingRows = [
    {
      id: 'inv-demo-01',
      invoiceNumber: 'INV-2026-1041',
      patientId: 'pat-demo-01',
      patientName: 'Elena Rostova',
      department: 'Cardiology',
      serviceDescription: 'Outpatient administrative consultation & diagnostic intake',
      amount: 420,
      insuranceCovered: 395,
      patientDue: 25,
      issuedDate: lastWeek,
      dueDate: inFourDays,
      status: 'paid',
    },
    {
      id: 'inv-demo-02',
      invoiceNumber: 'INV-2026-1042',
      patientId: 'pat-demo-02',
      patientName: 'Marcus Holloway',
      department: 'Neurology & Family Care',
      serviceDescription: 'New patient clinic registration & initial visit package',
      amount: 310,
      insuranceCovered: 240,
      patientDue: 70,
      issuedDate: yesterday,
      dueDate: formatDateOffset(14),
      status: 'pending',
    },
    {
      id: 'inv-demo-03',
      invoiceNumber: 'INV-2026-1043',
      patientId: 'pat-demo-04',
      patientName: 'Daniel Okafor',
      department: 'Orthopedics',
      serviceDescription: 'Imaging authorization coordination & specialist visit',
      amount: 680,
      insuranceCovered: 500,
      patientDue: 180,
      issuedDate: formatDateOffset(-21),
      dueDate: yesterday,
      status: 'overdue',
    },
    {
      id: 'inv-demo-04',
      invoiceNumber: 'INV-2026-1044',
      patientId: 'pat-demo-03',
      patientName: 'Sophia Chen',
      department: 'Pediatrics',
      serviceDescription: 'Pediatric wellness visit & administrative school form',
      amount: 195,
      insuranceCovered: 175,
      patientDue: 20,
      issuedDate: lastWeek,
      dueDate: tomorrow,
      status: 'in_review',
    },
  ];

  for (const inv of billingRows) {
    const { id, ...billingData } = inv;
    batch.set(doc(db, 'billingRecords', id), {
      ...billingData,
      ownerUid: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Sample Documents (3)
  const sampleDocs = [
    {
      id: 'doc-file-01',
      fileName: 'Patient_Intake_Form_Elena_Rostova.pdf',
      mimeType: 'application/pdf',
      fileSize: 245760,
      category: 'Registration Forms',
      summary: 'Completed outpatient registration and emergency contact form for Elena Rostova.',
      contentPreview: 'Form Type: New Patient Intake. Department: Cardiology. Emergency contact verified.',
      patientName: 'Elena Rostova',
      uploadedByName: actorName,
    },
    {
      id: 'doc-file-02',
      fileName: 'BlueCross_PPO_Coverage_Summary_2027.pdf',
      mimeType: 'application/pdf',
      fileSize: 412900,
      category: 'Insurance Policies',
      summary: 'Verified PPO Platinum policy benefits card and copay schedule.',
      contentPreview: 'Provider: BlueCross BlueShield. Policy: BCBS-9482-1104. Standard Specialist Copay: $25.',
      patientName: 'Elena Rostova',
      uploadedByName: actorName,
    },
    {
      id: 'doc-file-03',
      fileName: 'HIPAA_Privacy_Notice_Acknowledgement.txt',
      mimeType: 'text/plain',
      fileSize: 18432,
      category: 'Compliance & Consent',
      summary: 'Signed administrative privacy and data protection acknowledgement.',
      contentPreview: 'Demonstration system privacy acknowledgement confirming fictional data handling practices.',
      patientName: 'Marcus Holloway',
      uploadedByName: actorName,
    },
  ];

  for (const d of sampleDocs) {
    const { id, ...docData } = d;
    batch.set(doc(db, 'documents', id), {
      ...docData,
      ownerUid: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Initial activity log entry (1)
  batch.set(doc(db, 'activityLogs', 'log-init-demo'), {
    action: 'Sample Hospital Workspace Initialized',
    entityType: 'system',
    entityRef: 'DEMO-SEED',
    details: 'Loaded fictional patients, doctors, departments, appointments, insurance, billing, and documents.',
    actorUid,
    actorName: actorName.slice(0, 120),
    actorRole: 'admin',
    createdAt: serverTimestamp(),
  });

  // Sentinel doc
  batch.set(doc(db, 'systemConfig', 'demo_seed'), {
    seeded: true,
    seededBy: actorUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'systemConfig/demo_seed');
  }
}
