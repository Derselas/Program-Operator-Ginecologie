import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const admin = require('../functions/node_modules/firebase-admin');

process.env.FIREBASE_AUTH_EMULATOR_HOST =
  process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST =
  process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'demo-program-operator';

admin.initializeApp({ projectId: PROJECT_ID });

const auth = admin.auth();
const db = admin.firestore();

function getTodayBucharest() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Bucharest',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

async function seed() {
  console.log('Inițializare date fictive în emulatorul local Firebase...');

  // 1. Cont Master (Derselas)
  const masterEmail = 'derselas@program-operator.ro';
  let masterRecord;
  try {
    masterRecord = await auth.getUserByEmail(masterEmail);
  } catch {
    masterRecord = await auth.createUser({
      email: masterEmail,
      password: 'D3rs3las8$',
      displayName: 'Derselas',
    });
  }

  await db.collection('authorizedUsers').doc(masterRecord.uid).set({
    username: 'Derselas',
    email: masterEmail,
    displayName: 'Derselas',
    role: 'admin',
    staffCategory: 'Master',
    active: true,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // 2. Utilizator autorizat demonstrativ (personal)
  const demoEmail = 'programare@exemplu.ro';
  const demoPassword = 'ParolaDemo2026!';
  const demoName = 'Asist. Programare Demo';

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(demoEmail);
  } catch {
    userRecord = await auth.createUser({
      email: demoEmail,
      password: demoPassword,
      displayName: demoName,
    });
  }

  await db.collection('authorizedUsers').doc(userRecord.uid).set({
    username: 'programare',
    email: demoEmail,
    displayName: demoName,
    role: 'staff',
    staffCategory: 'Asistent',
    active: true,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // 2. Medici fictivi
  const doctors = [
    {
      id: 'doc-exemplu-a',
      lastName: 'Exemplu',
      firstName: 'Andrei',
      displayTitle: 'Dr. Exemplu A',
      email: 'dr.exemplu.a@exemplu.ro',
      phone: '0700 000 001',
      active: true,
    },
    {
      id: 'doc-exemplu-b',
      lastName: 'Exemplu',
      firstName: 'Bianca',
      displayTitle: 'Dr. Exemplu B',
      email: 'dr.exemplu.b@exemplu.ro',
      phone: '0700 000 002',
      active: true,
    },
    {
      id: 'doc-exemplu-c',
      lastName: 'Exemplu',
      firstName: 'Cristian',
      displayTitle: 'Dr. Exemplu C',
      email: 'dr.exemplu.c@exemplu.ro',
      phone: '0700 000 003',
      active: true,
    },
    {
      id: 'doc-exemplu-d',
      lastName: 'Exemplu',
      firstName: 'Diana',
      displayTitle: 'Dr. Exemplu D',
      email: 'dr.exemplu.d@exemplu.ro',
      phone: '0700 000 004',
      active: true,
    },
  ];

  for (const docItem of doctors) {
    const { id, ...rest } = docItem;
    await db.collection('doctors').doc(id).set({
      ...rest,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  // 3. Catalog tipuri de operații și proceduri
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
      id: 'proc-rezectie-sept',
      typeId: 'type-histeroscopie',
      name: 'Rezecție sept uterin histeroscopică',
    },
    {
      id: 'proc-chistectomie-laparoscopica',
      typeId: 'type-laparoscopie',
      name: 'Chistectomie ovariană laparoscopică',
    },
    {
      id: 'proc-miomectomie-laparoscopica',
      typeId: 'type-laparoscopie',
      name: 'Miomectomie laparoscopică',
    },
    {
      id: 'proc-cezariana',
      typeId: 'type-obstetrica',
      name: 'Operație cezariană segmentotransversală',
    },
    {
      id: 'proc-cerclaj',
      typeId: 'type-obstetrica',
      name: 'Cerclaj col uterin',
    },
    {
      id: 'proc-histerectomie-totala',
      typeId: 'type-chirurgie-clasica',
      name: 'Histerectomie totală cu anexectomie bilaterală',
    },
    {
      id: 'proc-conizatie',
      typeId: 'type-chirurgie-clasica',
      name: 'Conizație col uterin',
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

  // 4. Setări implicite
  await db.collection('settings').doc('notifications').set({
    enabled: true,
    sendTime: '16:00',
    timezone: 'Europe/Bucharest',
    testMode: true,
    testRecipientEmail: 'test-notificari@exemplu.ro',
  });

  await db.collection('settings').doc('print').set({
    leftRoleTitle: 'Medic șef clinică,',
    leftSignatoryName: 'Prof. Univ. Dr. Exemplu Șef',
    rightRoleTitle: 'Medic coordonator bloc operator,',
    rightSignatoryName: 'Dr. Exemplu Coordonator',
  });

  // 5. Un caz fictiv pentru ziua de astăzi
  const today = getTodayBucharest();
  await db.collection('cases').doc('demo-case-today-1').set({
    date: today,
    orderIndex: 1,
    status: 'scheduled',
    patientName: 'Pacientă demonstrativă A',
    age: 45,
    diagnosis: 'Diagnostic demonstrativ',
    procedures: [
      {
        procedureId: 'proc-histeroscopie-operatorie',
        typeId: 'type-histeroscopie',
        typeName: 'Histeroscopie',
        name: 'Histeroscopie operatorie',
      },
    ],
    team: [
      {
        doctorId: 'doc-exemplu-a',
        displayTitle: 'Dr. Exemplu A',
        email: 'dr.exemplu.a@exemplu.ro',
        isPrimary: true,
      },
      {
        doctorId: 'doc-exemplu-b',
        displayTitle: 'Dr. Exemplu B',
        email: 'dr.exemplu.b@exemplu.ro',
        isPrimary: false,
      },
    ],
    doctorIds: ['doc-exemplu-a', 'doc-exemplu-b'],
    createdByUid: userRecord.uid,
    createdByEmail: demoEmail,
    createdByName: demoName,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedByUid: userRecord.uid,
    updatedByEmail: demoEmail,
    updatedByName: demoName,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  console.log('Datele demonstrative au fost încărcate cu succes!');
  console.log(`Cont de test: ${demoEmail} / ${demoPassword}`);
  console.log(`Program de azi (${today}): 1 pacientă demonstrativă adăugată.`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Eroare la inițializarea datelor demonstrative:', err);
  process.exit(1);
});
