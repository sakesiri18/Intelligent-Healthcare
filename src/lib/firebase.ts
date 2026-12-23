import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  addDoc,
  collection,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { ActivityEntityType, UserRole } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function generateCode(prefix: string): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  const suffix = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `${prefix}-${num}${suffix}`;
}

export async function logActivity(params: {
  action: string;
  entityType: ActivityEntityType;
  entityRef?: string;
  details: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'activityLogs'), {
      action: params.action.slice(0, 120),
      entityType: params.entityType,
      ...(params.entityRef ? { entityRef: params.entityRef.slice(0, 100) } : {}),
      details: params.details.slice(0, 300),
      actorUid: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      actorRole: params.actorRole,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Do not interrupt primary workflow if activity log fails due to permissions
    console.warn('Activity log skipped:', err);
  }
}
