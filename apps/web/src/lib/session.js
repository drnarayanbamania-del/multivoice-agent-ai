import { auth, firebaseConfigured } from './firebase.js';

export async function apiHeaders() {
  if (!firebaseConfigured) return {};
  const user = auth?.currentUser;
  if (!user) throw new Error('Please sign in with Firebase first.');
  const tenantId = localStorage.getItem('narayan_tenant_id');
  if (!tenantId) throw new Error('Enter your workspace ID in the sign-in screen.');
  return {
    Authorization: `Bearer ${await user.getIdToken()}`,
    'X-Tenant-Id': tenantId,
  };
}
