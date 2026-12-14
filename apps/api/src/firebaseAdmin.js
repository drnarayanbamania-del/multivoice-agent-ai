/** Shared Firebase Admin initialization for Auth and Firestore. */
let adminPromise;
export async function getFirebaseAdmin() {
  if (!adminPromise) {
    adminPromise = (async () => {
      const admin = await import('firebase-admin');
      const options = {};
      if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        let serviceAccount;
        try { serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON); }
        catch { throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain valid JSON.'); }
        options.credential = admin.credential.cert(serviceAccount);
      } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        // Local development can use the standard ADC service-account file path.
        options.credential = admin.credential.applicationDefault();
      } else if (process.env.NODE_ENV === 'production') {
        throw new Error('Configure FIREBASE_SERVICE_ACCOUNT_JSON or workload identity credentials for production.');
      }
      const app = admin.getApps().length ? admin.getApp() : admin.initializeApp(options);
      return { app, auth: admin.auth(app), db: admin.firestore(app) };
    })().catch((error) => { adminPromise = undefined; throw error; });
  }
  return adminPromise;
}
