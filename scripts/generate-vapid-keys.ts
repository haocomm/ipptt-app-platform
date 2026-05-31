import webpush from 'web-push';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const existingPublic = process.env.VAPID_PUBLIC_KEY;
const existingPrivate = process.env.VAPID_PRIVATE_KEY;

if (existingPublic && existingPrivate) {
  console.log('VAPID keys already exist in .env:');
  console.log(`  PUBLIC_KEY=${existingPublic}`);
  console.log(`  PRIVATE_KEY=${existingPrivate.substring(0, 8)}...`);
  console.log('\nTo regenerate, remove them from .env first.');
  process.exit(0);
}

const vapidKeys = webpush.generateVAPIDKeys();

console.log('Add these to your .env file:\n');
console.log(`VAPID_PUBLIC_KEY=${vapidKeys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${vapidKeys.privateKey}`);
console.log('\nVAPID_SUBJECT=mailto:admin@ipptt.com');
