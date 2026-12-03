import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const admin = require('../functions/node_modules/firebase-admin');
const {
  dispatchNotificationsForDate,
  getCurrentHHMMInTimezone,
  getNotificationSettings,
  getTomorrowInTimezone,
} = require('../functions/lib/notifications');

function initAdmin() {
  if (admin.apps.length) return;

  const serviceAccountRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (serviceAccountRaw) {
    const serviceAccount = JSON.parse(serviceAccountRaw);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    return;
  }

  if (process.env.FIRESTORE_EMULATOR_HOST) {
    admin.initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID || 'demo-program-operator',
    });
    return;
  }

  admin.initializeApp();
}

async function main() {
  initAdmin();
  const db = admin.firestore();

  const settings = await getNotificationSettings(db);
  if (!settings.enabled) {
    console.log('Notificările automate sunt dezactivate în setările aplicației.');
    return;
  }

  const forceRun = process.env.FORCE_RUN === 'true';
  const targetDate =
    process.env.TARGET_DATE && /^\d{4}-\d{2}-\d{2}$/.test(process.env.TARGET_DATE)
      ? process.env.TARGET_DATE
      : getTomorrowInTimezone(settings.timezone);

  const nowHHMM = getCurrentHHMMInTimezone(new Date(), settings.timezone);

  if (!forceRun && nowHHMM < settings.sendTime) {
    console.log(
      `Ora curentă (${nowHHMM} ${settings.timezone}) este înainte de ora configurată (${settings.sendTime}). Nu se trimit încă notificări.`
    );
    return;
  }

  const runSnap = await db.collection('notificationRuns').doc(targetDate).get();
  const alreadyInitialSent = Boolean(runSnap.exists && runSnap.data()?.initialSentAt);
  const mode = alreadyInitialSent ? 'update' : 'initial';

  console.log(
    `Rulare notificări pentru ${targetDate} (mod: ${mode}, mod test: ${settings.testMode}, ora ${settings.timezone}: ${nowHHMM})...`
  );

  const summary = await dispatchNotificationsForDate(db, targetDate, {
    mode,
    triggeredBy: forceRun ? 'github-actions-manual' : 'github-actions-cron',
  });

  console.log('Rezumat trimitere:', JSON.stringify(summary, null, 2));

  if (summary.errorCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Eroare la rularea notificărilor:', err);
  process.exit(1);
});
