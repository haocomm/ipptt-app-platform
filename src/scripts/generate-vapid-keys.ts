/**
 * generate-vapid-keys.ts
 *
 * Generates a VAPID key pair for web push notifications.
 * Run: npx ts-node src/scripts/generate-vapid-keys.ts
 *
 * Output: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY to copy into .env
 */
import webPush from 'web-push';

const vapidKeys = webPush.generateVAPIDKeys();

console.log('=== VAPID Key Pair Generated ===\n');
console.log(`VAPID_PUBLIC_KEY=${vapidKeys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${vapidKeys.privateKey}`);
console.log('\nAdd these to your .env file.');
console.log('VAPID_SUBJECT should be set to: mailto:admin@ipptt.com\n');
