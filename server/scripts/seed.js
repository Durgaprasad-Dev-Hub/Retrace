import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import { assertConfig } from '../config.js';
import { connectDb } from '../db.js';
import User from '../models/User.js';
import Item from '../models/Item.js';
import { runReportPipeline } from '../agents/pipeline.js';
import { approximate } from '../utils/geo.js';

/** Fictional demo data, clearly flagged isDemo. Re-running replaces previous demo data. */
assertConfig();
await connectDb();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo#Retrace2026';
const day = (n, h = 10) => { const d = new Date(Date.now() - n * 864e5); d.setHours(h, 0, 0, 0); return d; };

const demoUsers = await User.find({ isDemo: true });
await Item.deleteMany({ owner: { $in: demoUsers.map((u) => u._id) } });
await User.deleteMany({ isDemo: true });
const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
const [asha, ravi, meera] = await User.create([
  { name: 'Asha Verma', email: 'asha@demo.retrace.test', passwordHash: hash, isDemo: true },
  { name: 'Ravi Kumar', email: 'ravi@demo.retrace.test', passwordHash: hash, isDemo: true },
  { name: 'Meera Rao', email: 'meera@demo.retrace.test', passwordHash: hash, isDemo: true },
]);

const mk = (owner, o) => {
  const coords = [o.lng, o.lat];
  return {
    owner: owner._id, caseNo: `RT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, isDemo: true, images: [],
    location: { type: 'Point', coordinates: coords }, publicLocation: { type: 'Point', coordinates: approximate(coords) }, locationLabel: o.label, publicLabel: o.area,
    eventAt: o.at, type: o.type, title: o.title, category: o.category, colors: o.colors, brand: o.brand || '', material: o.material || '', description: o.description,
    distinguishing: o.distinguishing || [], private: { details: o.details || '', evidence: o.evidence || [] },
  };
};
const specs = [
  [asha, { type: 'lost', title: 'Black leather bifold wallet', category: 'wallet', colors: ['black'], brand: 'Hidesign', material: 'leather', description: 'Black leather bifold wallet with a worn corner, lost near the metro station.', at: day(3), lat: 17.4375, lng: 78.4483, label: 'Ameerpet metro, exit 2', area: 'Ameerpet area', distinguishing: ['worn top-left corner'] }],
  [ravi, { type: 'found', title: 'Black leather wallet', category: 'wallet', colors: ['black'], brand: 'Hidesign', material: 'leather', description: 'Found a black leather wallet with a worn corner on a bench outside the metro station.', at: day(2), lat: 17.4379, lng: 78.4489, label: 'Bench outside Ameerpet metro', area: 'Ameerpet area', details: 'Contains a library card and a folded photo of a dog.', evidence: [{ label: 'Library card name', value: 'Asha V' }, { label: 'Photo inside', value: 'dog on a beach' }, { label: 'Cash inside', value: 'two 500 rupee notes' }] }],
  [meera, { type: 'lost', title: 'Silver wristwatch with engraving', category: 'watch', colors: ['silver'], brand: 'Titan', material: 'steel', description: 'Silver analogue wristwatch, steel strap, lost at the lake promenade.', at: day(5), lat: 17.4239, lng: 78.4738, label: 'Hussain Sagar promenade', area: 'Tank Bund area' }],
  [ravi, { type: 'found', title: 'Silver Titan watch', category: 'watch', colors: ['silver'], brand: 'Titan', material: 'steel', description: 'Silver analogue watch with steel strap found near the lake promenade.', at: day(4), lat: 17.4245, lng: 78.4731, label: 'Near the lake promenade steps', area: 'Tank Bund area', evidence: [{ label: 'Engraving on the case back', value: 'To M, always on time' }, { label: 'Strap link removed', value: 'two links' }] }],
  [asha, { type: 'found', title: 'Set of three keys on a blue tag', category: 'keys', colors: ['blue', 'silver'], description: 'Three keys on a blue fabric tag, found in a café.', at: day(1), lat: 17.4504, lng: 78.3808, label: 'Café in Madhapur', area: 'Madhapur area', details: 'Tag has a handwritten number.', evidence: [{ label: 'Number on tag', value: '14B' }] }],
  [meera, { type: 'lost', title: 'Navy umbrella with wooden handle', category: 'umbrella', colors: ['navy'], material: 'wood', description: 'Navy folding umbrella with a wooden handle, left in an auto-rickshaw.', at: day(6), lat: 17.3616, lng: 78.4747, label: 'Charminar, near the arch', area: 'Charminar area' }],
];
for (const [owner, spec] of specs) {
  const item = await Item.create(mk(owner, spec));
  await runReportPipeline(item._id);
}
console.log(`Seeded ${specs.length} fictional reports. Demo logins (password "${DEMO_PASSWORD}"): asha@demo.retrace.test, ravi@demo.retrace.test, meera@demo.retrace.test`);
await mongoose.disconnect();
