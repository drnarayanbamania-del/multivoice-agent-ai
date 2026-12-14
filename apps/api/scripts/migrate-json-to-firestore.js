import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getFirebaseAdmin } from '../src/firebaseAdmin.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const sourcePath = path.resolve(process.env.DATA_FILE || path.join(here, '../data/db.json'));
const apply = process.argv.includes('--apply');
const collections = ['agents', 'contacts', 'calls', 'knowledge'];

if (!fs.existsSync(sourcePath)) {
  console.error(`Local database file not found: ${sourcePath}`);
  process.exit(1);
}
const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
const tenants = Array.isArray(source.tenants) ? source.tenants : [];
const records = collections.flatMap((collection) => (Array.isArray(source[collection]) ? source[collection] : []).map((item) => ({ collection, item })));
const invalid = records.filter(({ item }) => !item?.id || !item?.tenantId || !/^[A-Za-z0-9_-]{1,128}$/.test(item.tenantId));
if (invalid.length) {
  console.error(`Refusing migration: ${invalid.length} records have missing IDs or invalid tenant IDs.`);
  process.exit(1);
}

console.log(`Source: ${sourcePath}`);
console.log(`Mode: ${apply ? 'APPLY (writes to Firestore)' : 'DRY RUN (no writes)'}`);
console.log(`Tenants: ${tenants.length}; application records: ${records.length}`);
for (const collection of collections) {
  const count = records.filter((entry) => entry.collection === collection).length;
  console.log(`  ${collection}: ${count}`);
}
if (!apply) {
  console.log('Dry run only. Review the counts, configure Firebase Admin credentials, then rerun with --apply to write.');
  process.exit(0);
}

const { db } = await getFirebaseAdmin();
let created = 0;
let skipped = 0;
let batch = db.batch();
let pending = 0;
async function commitIfNeeded(force = false) {
  if (pending >= 400 || (force && pending > 0)) {
    await batch.commit();
    batch = db.batch();
    pending = 0;
  }
}

for (const tenant of tenants) {
  if (!tenant?.id || !/^[A-Za-z0-9_-]{1,128}$/.test(tenant.id)) {
    throw new Error('Invalid tenant document in source database.');
  }
  const ref = db.collection('tenants').doc(tenant.id);
  const snapshot = await ref.get();
  if (snapshot.exists) {
    skipped += 1;
  } else {
    batch.create(ref, { ...tenant, ownerUid: tenant.ownerUid || null, migratedAt: new Date().toISOString() });
    pending += 1;
    created += 1;
    await commitIfNeeded();
  }
}

for (const { collection, item } of records) {
  const ref = db.collection('tenants').doc(item.tenantId).collection(collection).doc(item.id);
  const snapshot = await ref.get();
  if (snapshot.exists) {
    skipped += 1;
    continue;
  }
  batch.create(ref, { ...item, migratedAt: new Date().toISOString() });
  pending += 1;
  created += 1;
  await commitIfNeeded();
}
await commitIfNeeded(true);
console.log(`Migration finished. Created: ${created}; skipped existing: ${skipped}.`);
console.log('Next: create/verify each Firebase Authentication member document before enabling production access.');
