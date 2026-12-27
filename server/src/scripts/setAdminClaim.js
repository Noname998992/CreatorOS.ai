/**
 * One-time CLI utility to grant the designated primary administrator role
 * via Firebase Auth Custom Claims.
 *
 * Usage:
 *   node src/scripts/setAdminClaim.js <ADMIN_EMAIL_OR_UID>
 *
 * Never hardcode admin passwords in source code.
 */
import '../config/env.js';
import { getAuth, getFirestore } from '../config/firebase.js';

const identifier = process.argv[2];

if (!identifier) {
  console.error('Usage: node src/scripts/setAdminClaim.js <email-or-uid>');
  process.exit(1);
}

async function run() {
  const auth = getAuth();
  if (!auth) {
    console.error('Firebase Admin SDK is not configured. Check server/.env.');
    process.exit(1);
  }

  const user = identifier.includes('@')
    ? await auth.getUserByEmail(identifier)
    : await auth.getUser(identifier);

  await auth.setCustomUserClaims(user.uid, { role: 'admin', admin: true });

  const db = getFirestore();
  if (db) {
    await db.collection('users').doc(user.uid).set(
      {
        role: 'admin',
        email: user.email,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  }

  console.log(`Granted admin custom claim to ${user.email || user.uid} (UID: ${user.uid}).`);
  console.log('The user must sign out and sign back in to refresh their ID token.');
}

run().catch((err) => {
  console.error('Failed to grant admin claim:', err.message);
  process.exit(1);
});
