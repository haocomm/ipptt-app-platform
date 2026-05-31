const mongoose = require('mongoose');
const { Schema } = mongoose;

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ipptt';

const managerSchema = new Schema(
  {
    email: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    role: { type: String, enum: ['admin', 'user'], default: 'user' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    oauthProvider: { type: String },
    oauthId: { type: String },
    refreshToken: { type: String },
    avatarUrl: { type: String },
  },
  { timestamps: true }
);

const Manager = mongoose.model('Manager', managerSchema);

const testUsers = [
  {
    email: 'e2e-admin@test.local',
    name: 'E2E Admin',
    role: 'admin',
    status: 'approved',
    oauthProvider: 'test',
    oauthId: 'e2e-admin-001',
  },
  {
    email: 'e2e-user@test.local',
    name: 'E2E User',
    role: 'user',
    status: 'approved',
    oauthProvider: 'test',
    oauthId: 'e2e-user-001',
  },
  {
    email: 'e2e-pending@test.local',
    name: 'E2E Pending',
    role: 'user',
    status: 'pending',
    oauthProvider: 'test',
    oauthId: 'e2e-pending-001',
  },
];

async function seed() {
  console.log(`Connecting to MongoDB: ${MONGODB_URI}`);
  await mongoose.connect(MONGODB_URI);
  console.log('Connected.');

  for (const user of testUsers) {
    const result = await Manager.findOneAndUpdate(
      { email: user.email },
      { $set: user },
      { upsert: true, new: true }
    );
    console.log(`Upserted: ${result.email} (role=${result.role}, status=${result.status})`);
  }

  await mongoose.disconnect();
  console.log('Seed complete. Disconnected.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
