import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const admin = require('../functions/node_modules/firebase-admin');

async function main() {
  const saPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!saPath || !fs.existsSync(saPath)) {
    throw new Error('GOOGLE_APPLICATION_CREDENTIALS lipsește.');
  }

  const sa = JSON.parse(fs.readFileSync(saPath, 'utf8'));
  const projectId = sa.project_id;
  if (!projectId) {
    throw new Error('project_id lipsește din cheia Service Account.');
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(sa),
      projectId,
    });
  }

  const auth = admin.auth();
  const db = admin.firestore();

  // 1. Asigură existența Contului Master (Derselas) fără a suprascrie parola dacă există deja
  const masterEmail = 'derselas@program-operator.ro';
  let masterUser;
  try {
    masterUser = await auth.getUserByEmail(masterEmail);
    console.log('Contul Master Derselas există deja în Firebase Auth.');
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      masterUser = await auth.createUser({
        email: masterEmail,
        password: process.env.MASTER_INITIAL_PASSWORD || 'D3rs3las8$',
        displayName: 'Derselas',
      });
      console.log('Contul Master Derselas a fost creat în Firebase Auth.');
    } else {
      throw err;
    }
  }

  await db
    .collection('authorizedUsers')
    .doc(masterUser.uid)
    .set(
      {
        username: 'Derselas',
        email: masterEmail,
        displayName: 'Derselas',
        role: 'admin',
        staffCategory: 'Master',
        active: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  console.log('Documentul authorizedUsers pentru Derselas este sincronizat.');

  // 2. Inițializează setările implicite doar dacă nu există încă
  const notifRef = db.collection('settings').doc('notifications');
  if (!(await notifRef.get()).exists) {
    await notifRef.set({
      enabled: true,
      sendTime: '16:00',
      timezone: 'Europe/Bucharest',
      testMode: true,
      testRecipientEmail: '',
    });
    console.log('Setările implicite de notificare au fost inițializate.');
  }

  const printRef = db.collection('settings').doc('print');
  if (!(await printRef.get()).exists) {
    await printRef.set({
      leftRoleTitle: 'Medic șef clinică,',
      leftSignatoryName: 'Prof. Univ. Dr. Exemplu Șef',
      rightRoleTitle: 'Medic coordonator bloc operator,',
      rightSignatoryName: 'Dr. Exemplu Coordonator',
    });
    console.log('Setările implicite de tipărire au fost inițializate.');
  }

  // 3. Inițializează catalogul de proceduri doar dacă este complet gol
  const existingTypes = await db.collection('procedureTypes').limit(1).get();
  if (existingTypes.empty) {
    const types = [
      { id: 'type-histeroscopie', name: 'Histeroscopie' },
      { id: 'type-laparoscopie', name: 'Laparoscopie' },
      { id: 'type-obstetrica', name: 'Obstetrică' },
      { id: 'type-chirurgie-clasica', name: 'Chirurgie ginecologică clasică' },
    ];
    for (const t of types) {
      await db.collection('procedureTypes').doc(t.id).set({
        name: t.name,
        active: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    const procedures = [
      {
        id: 'proc-histeroscopie-operatorie',
        typeId: 'type-histeroscopie',
        name: 'Histeroscopie operatorie',
      },
      {
        id: 'proc-polipectomie-histeroscopica',
        typeId: 'type-histeroscopie',
        name: 'Polipectomie histeroscopică',
      },
      {
        id: 'proc-chistectomie-laparoscopica',
        typeId: 'type-laparoscopie',
        name: 'Chistectomie ovariană laparoscopică',
      },
      {
        id: 'proc-cezariana',
        typeId: 'type-obstetrica',
        name: 'Operație cezariană segmentotransversală',
      },
      {
        id: 'proc-histerectomie-totala',
        typeId: 'type-chirurgie-clasica',
        name: 'Histerectomie totală cu anexectomie bilaterală',
      },
    ];
    for (const p of procedures) {
      await db.collection('procedures').doc(p.id).set({
        typeId: p.typeId,
        name: p.name,
        active: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    console.log('Catalogul inițial de operații a fost creat.');
  }

  // 4. Obține configurația Web App Firebase prin Management API
  const tokenObj = await admin.app().options.credential.getAccessToken();
  const accessToken = tokenObj.access_token;

  const listRes = await fetch(
    `https://firebase.googleapis.com/v1beta1/projects/${projectId}/webApps`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!listRes.ok) {
    const errText = await listRes.text();
    throw new Error(
      `Nu s-au putut citi aplicațiile Web Firebase (${listRes.status}): ${errText}`
    );
  }

  const listJson = await listRes.json();
  let webApp = Array.isArray(listJson.apps) ? listJson.apps[0] : null;

  if (!webApp) {
    console.log('Nu există încă o aplicație Web în proiect; se creează automat...');
    const createRes = await fetch(
      `https://firebase.googleapis.com/v1beta1/projects/${projectId}/webApps`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ displayName: 'Program Operator Web' }),
      }
    );
    if (!createRes.ok) {
      const errText = await createRes.text();
      throw new Error(
        `Nu s-a putut crea aplicația Web Firebase (${createRes.status}): ${errText}`
      );
    }
    const op = await createRes.json();
    // Așteaptă operația long-running câteva secunde
    for (let i = 0; i < 10; i += 1) {
      await new Promise((r) => setTimeout(r, 2000));
      const checkRes = await fetch(
        `https://firebase.googleapis.com/v1beta1/projects/${projectId}/webApps`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const checkJson = await checkRes.json();
      if (Array.isArray(checkJson.apps) && checkJson.apps.length > 0) {
        webApp = checkJson.apps[0];
        break;
      }
    }
    if (!webApp) {
      throw new Error(`Operația de creare Web App nu s-a finalizat: ${op.name || ''}`);
    }
  }

  const cfgRes = await fetch(
    `https://firebase.googleapis.com/v1beta1/${webApp.name}/config`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!cfgRes.ok) {
    const errText = await cfgRes.text();
    throw new Error(
      `Nu s-a putut citi configurația Web App (${cfgRes.status}): ${errText}`
    );
  }

  const cfg = await cfgRes.json();
  const envContent = [
    'VITE_DEMO_PREVIEW=false',
    'VITE_USE_EMULATORS=false',
    `VITE_FIREBASE_API_KEY=${cfg.apiKey || ''}`,
    `VITE_FIREBASE_AUTH_DOMAIN=${cfg.authDomain || `${projectId}.firebaseapp.com`}`,
    `VITE_FIREBASE_PROJECT_ID=${cfg.projectId || projectId}`,
    `VITE_FIREBASE_STORAGE_BUCKET=${cfg.storageBucket || ''}`,
    `VITE_FIREBASE_MESSAGING_SENDER_ID=${cfg.messagingSenderId || ''}`,
    `VITE_FIREBASE_APP_ID=${cfg.appId || ''}`,
  ].join('\n');

  fs.writeFileSync('.env.production.local', `${envContent}\n`, 'utf8');
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `project_id=${projectId}\n`);
  }
  console.log(`Configurația Firebase pentru proiectul ${projectId} a fost generată cu succes.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
