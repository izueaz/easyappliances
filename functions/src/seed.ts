/**
 * Seed Firestore with the same sample data the hosted prototype uses.
 *   Emulator:  FIRESTORE_EMULATOR_HOST=localhost:8080 npm run seed
 *   Real project (careful!): GOOGLE_APPLICATION_CREDENTIALS=key.json npm run seed -- --yes
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { db } from './admin';

async function main() {
  const live = !process.env.FIRESTORE_EMULATOR_HOST;
  if (live && !process.argv.includes('--yes')) {
    console.error('Refusing to seed a real project without --yes. Start the emulator or pass --yes.');
    process.exit(1);
  }
  const seed = JSON.parse(readFileSync(join(__dirname, '..', '..', 'seed', 'seed.json'), 'utf8')) as Record<string, Array<Record<string, unknown> & { id: string }>>;
  const batch = db.batch(); let n = 0;
  for (const [collection, docs] of Object.entries(seed)) {
    for (const { id, ...data } of docs) {
      if (collection === 'jobs') {
        // Internal notes go to jobs/{id}/internal (customers cannot read it); inline photos are prototype-only.
        const { notes, photos: _photos, ...job } = data as Record<string, unknown> & { notes?: Array<Record<string, unknown>> };
        batch.set(db.collection(collection).doc(id), { ...job, photoUrls: [] }); n++;
        for (const note of notes ?? []) { batch.set(db.collection(`jobs/${id}/internal`).doc(), note); n++; }
        continue;
      }
      batch.set(db.collection(collection).doc(id), data); n++;
    }
  }
  batch.set(db.doc('counters/jobs'), { next: 1049 });
  batch.set(db.doc('counters/orders'), { next: 2322 });
  await batch.commit();
  console.log(`Seeded ${n} documents${live ? ' into the LIVE project' : ' into the emulator'}.`);
}
main().catch((e) => { console.error(e); process.exit(1); });
