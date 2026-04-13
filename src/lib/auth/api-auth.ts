import admin from 'firebase-admin';
import { getAuth } from 'firebase-admin/auth';

// Initialize Firebase Admin once
function getFirebaseAdmin() {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL?.replace(/\\n/g, '\n'),
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      }),
    });
  }
  return getAuth();
}

/**
 * Verify Firebase token from API request Authorization header
 * @returns The user's Firebase UID
 */
export async function verifyApiToken(authHeader: string | null): Promise<string> {
  if (!authHeader) {
    throw new Error('Missing authorization header');
  }

  const token = authHeader.replace('Bearer ', '');
  const adminAuth = getFirebaseAdmin();
  const decodedToken = await adminAuth.verifyIdToken(token);
  return decodedToken.uid;
}
