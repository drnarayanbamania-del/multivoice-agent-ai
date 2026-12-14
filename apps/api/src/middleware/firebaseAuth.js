/** Firebase authentication + Firestore tenant membership enforcement. */
let adminApp;
let firestore;
let firebaseAuth;

async function getFirebaseAdmin() {
  if (!adminApp) {
    const admin = await import('firebase-admin');
    adminApp = admin.getApps().length ? admin.getApp() : admin.initializeApp();
    firebaseAuth = admin.auth(adminApp);
    firestore = admin.firestore(adminApp);
  }
  return { auth: firebaseAuth, db: firestore };
}

export async function verifyFirebaseToken(req, res, next) {
  if (process.env.FIREBASE_AUTH_REQUIRED !== 'true') {
    req.identity = { uid: 'local-demo-user', tenantId: 'tenant_demo', role: 'owner', mode: 'local-demo' };
    return next();
  }

  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ success: false, error: 'Missing Firebase ID token' });

    const tenantId = String(req.headers['x-tenant-id'] || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(tenantId)) {
      return res.status(400).json({ success: false, error: 'A valid X-Tenant-Id workspace header is required' });
    }

    const { auth, db } = await getFirebaseAdmin();
    const decoded = await auth.verifyIdToken(token, true);
    const memberRef = db.doc(`tenants/${tenantId}/members/${decoded.uid}`);
    const memberSnap = await memberRef.get();
    if (!memberSnap.exists || memberSnap.data()?.status !== 'active') {
      return res.status(403).json({ success: false, error: 'You are not an active member of this workspace' });
    }

    req.identity = {
      uid: decoded.uid,
      tenantId,
      role: ['owner', 'admin', 'member'].includes(memberSnap.data()?.role) ? memberSnap.data().role : 'member',
      mode: 'firebase',
    };
    return next();
  } catch (error) {
    if (error?.code === 'auth/id-token-revoked' || error?.code === 'auth/id-token-expired' || error?.code === 'auth/argument-error') {
      return res.status(401).json({ success: false, error: 'Invalid, expired, or revoked Firebase ID token' });
    }
    console.error('[auth] Firebase verification failed:', error?.message || error);
    return res.status(503).json({ success: false, error: 'Authentication service unavailable' });
  }
}
