/** Shared Firebase Admin initialization for Auth and Firestore. */
let adminPromise;
export async function getFirebaseAdmin() {
  if (!adminPromise) {
    adminPromise = (async () => {
      const admin = await import('firebase-admin');
      const app = admin.getApps().length ? admin.getApp() : admin.initializeApp();
      return { app, auth: admin.auth(app), db: admin.firestore(app) };
    })().catch((error) => { adminPromise = undefined; throw error; });
  }
  return adminPromise;
}
