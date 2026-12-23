import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import { isDemoDataSeeded, seedSampleHospitalData } from './lib/seedData';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { WorkspaceShell } from './components/WorkspaceShell';
import { DashboardView } from './components/DashboardView';
import { PatientsView } from './components/PatientsView';
import { AppointmentsView } from './components/AppointmentsView';
import { RemindersView } from './components/RemindersView';
import { AssistantView } from './components/AssistantView';
import { InsuranceView } from './components/InsuranceView';
import { BillingView } from './components/BillingView';
import { DocumentsView } from './components/DocumentsView';
import { AdminView } from './components/AdminView';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  type ActivityLog,
  type AdminDocument,
  type Appointment,
  type AppRoute,
  type BillingRecord,
  type Department,
  type Doctor,
  type InsuranceRecord,
  type Patient,
  type UserProfile,
} from './types';

function MediAdminApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');
  const [assistantInitialPrompt, setAssistantInitialPrompt] = useState<string | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [canSeed, setCanSeed] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [insuranceRecords, setInsuranceRecords] = useState<InsuranceRecord[]>([]);
  const [billingRecords, setBillingRecords] = useState<BillingRecord[]>([]);
  const [documents, setDocuments] = useState<AdminDocument[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    void testConnection();
  }, []);

  const ensureUserProfile = useCallback(async (user: User): Promise<UserProfile> => {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const isBootstrapAdmin =
      user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...data,
        uid: user.uid,
        role: isBootstrapAdmin ? 'admin' : data.role,
      };
    }

    const newProfile: UserProfile = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 120),
      email: (user.email || '').slice(0, 180),
      ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
      role: isBootstrapAdmin ? 'admin' : 'patient',
    };

    try {
      await setDoc(userRef, {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
    return newProfile;
  }, []);

  const loadWorkspaceData = useCallback(async (activeProfile: UserProfile) => {
    setLoadingData(true);
    const isPrivileged = activeProfile.role === 'admin' || activeProfile.role === 'staff';

    try {
      // Directory data readable by all verified signed-in users
      const [deptSnap, docSnap] = await Promise.all([
        getDocs(query(collection(db, 'departments'), limit(50))),
        getDocs(query(collection(db, 'doctors'), limit(50))),
      ]);
      setDepartments(deptSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Department, 'id'>) })));
      setDoctors(docSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Doctor, 'id'>) })));

      // Scoped queries enforcing RBAC & PII isolation matching firestore.rules
      const makeScopedQuery = (colName: string) =>
        isPrivileged
          ? query(collection(db, colName), limit(100))
          : query(
              collection(db, colName),
              where('ownerUid', '==', activeProfile.uid),
              limit(100)
            );

      const [patSnap, aptSnap, insSnap, billSnap, docsSnap] = await Promise.all([
        getDocs(makeScopedQuery('patients')),
        getDocs(makeScopedQuery('appointments')),
        getDocs(makeScopedQuery('insuranceRecords')),
        getDocs(makeScopedQuery('billingRecords')),
        getDocs(makeScopedQuery('documents')),
      ]);

      setPatients(patSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Patient, 'id'>) })));
      setAppointments(
        aptSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }))
      );
      setInsuranceRecords(
        insSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InsuranceRecord, 'id'>) }))
      );
      setBillingRecords(
        billSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BillingRecord, 'id'>) }))
      );
      setDocuments(
        docsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminDocument, 'id'>) }))
      );

      if (isPrivileged) {
        const logSnap = await getDocs(
          query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(60))
        ).catch(() => getDocs(query(collection(db, 'activityLogs'), limit(60))));
        setActivityLogs(
          logSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }))
        );
      } else {
        setActivityLogs([]);
      }

      if (activeProfile.role === 'admin') {
        const [usersSnap, seeded] = await Promise.all([
          getDocs(query(collection(db, 'users'), limit(100))),
          isDemoDataSeeded(),
        ]);
        setAllUsers(usersSnap.docs.map((d) => d.data() as UserProfile));
        setCanSeed(!seeded);
      } else {
        setAllUsers([]);
        setCanSeed(false);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'workspace');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const loadedProfile = await ensureUserProfile(user);
          setProfile(loadedProfile);
          await loadWorkspaceData(loadedProfile);
        } catch (err) {
          console.error('Failed to initialize workspace:', err);
          setAuthError('Unable to load your workspace profile. Please try signing in again.');
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [ensureUserProfile, loadWorkspaceData]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Sign-in error:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';

      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `This deployed domain (${host}) is not authorized for Google Sign-In yet. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, then try again.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Your browser blocked the Google Sign-In popup. Please allow popups for this site and click Sign in with Google again.'
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in window was closed before completing. Please try again.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Google Sign-In is disabled in Firebase Console. Enable Google under Authentication → Sign-in method.'
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while connecting to Google Sign-In. Please check your connection and retry.');
      } else if (code === 'auth/internal-error') {
        setAuthError(
          `Google Sign-In encountered an internal error. Verify that "${host}" is listed under Firebase Authorized domains and third-party popups are allowed.`
        );
      } else {
        setAuthError(
          code
            ? `Google Sign-In failed (${code}). Please verify your browser allows popups and this domain is authorized.`
            : 'Google Sign-In was cancelled or blocked. Please allow popups and try again.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveRoute('dashboard');
  };

  const handleRefresh = useCallback(async () => {
    if (profile) {
      await loadWorkspaceData(profile);
    }
  }, [profile, loadWorkspaceData]);

  const handleSeedSampleData = async () => {
    if (!profile || profile.role !== 'admin') return;
    setSeeding(true);
    try {
      await seedSampleHospitalData(profile.uid, profile.displayName);
      setCanSeed(false);
      await loadWorkspaceData(profile);
    } finally {
      setSeeding(false);
    }
  };

  const handleAskBillingAssistant = (question: string) => {
    setAssistantInitialPrompt(question);
    setActiveRoute('assistant');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#1D4ED8] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[#475569]">Loading MediAdmin AI…</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <LandingPage
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  const billingTotal = billingRecords.reduce((s, b) => s + b.amount, 0);

  return (
    <WorkspaceShell
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      profile={profile}
      onSignOut={handleSignOut}
    >
      {loadingData && patients.length === 0 && appointments.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 bg-white border border-[#E2E8F0] rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          {activeRoute === 'dashboard' && (
            <DashboardView
              profile={profile}
              patients={patients}
              appointments={appointments}
              billing={billingRecords}
              activityLogs={activityLogs}
              canSeed={canSeed}
              seeding={seeding}
              onSeedSampleData={handleSeedSampleData}
              onNavigate={setActiveRoute}
            />
          )}

          {activeRoute === 'patients' && (
            <PatientsView
              profile={profile}
              patients={patients}
              departments={departments}
              onRefresh={handleRefresh}
            />
          )}

          {activeRoute === 'appointments' && (
            <AppointmentsView
              profile={profile}
              appointments={appointments}
              patients={patients}
              doctors={doctors}
              departments={departments}
              onRefresh={handleRefresh}
            />
          )}

          {activeRoute === 'reminders' && (
            <RemindersView
              profile={profile}
              appointments={appointments}
              onRefresh={handleRefresh}
            />
          )}

          {activeRoute === 'assistant' && (
            <AssistantView
              departments={departments}
              initialPrompt={assistantInitialPrompt}
              onClearInitialPrompt={() => setAssistantInitialPrompt(null)}
            />
          )}

          {activeRoute === 'insurance' && (
            <InsuranceView
              profile={profile}
              records={insuranceRecords}
              patients={patients}
              onRefresh={handleRefresh}
            />
          )}

          {activeRoute === 'billing' && (
            <BillingView
              profile={profile}
              records={billingRecords}
              patients={patients}
              onRefresh={handleRefresh}
              onAskBillingAssistant={handleAskBillingAssistant}
            />
          )}

          {activeRoute === 'documents' && (
            <DocumentsView
              profile={profile}
              documents={documents}
              onRefresh={handleRefresh}
            />
          )}

          {activeRoute === 'admin' && (profile.role === 'admin' || profile.role === 'staff') && (
            <AdminView
              profile={profile}
              departments={departments}
              doctors={doctors}
              users={allUsers}
              activityLogs={activityLogs}
              patientCount={patients.length}
              appointmentCount={appointments.length}
              billingTotal={billingTotal}
              onRefresh={handleRefresh}
            />
          )}
        </>
      )}
    </WorkspaceShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MediAdminApp />
    </ErrorBoundary>
  );
}
