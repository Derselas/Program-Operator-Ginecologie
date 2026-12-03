import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const admin = require('../functions/node_modules/firebase-admin');

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--emulator') {
      args.emulator = true;
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      args[key] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv);
  const email = args.email?.trim();
  const password = args.password;
  const displayName = args.name?.trim() || email;

  if (!email || !password) {
    console.log(
      'Utilizare: node scripts/create-user.mjs --email "nume@spital.ro" --password "ParolaSigura123!" --name "Nume Prenume" [--emulator]'
    );
    process.exit(1);
  }

  if (args.emulator) {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
    admin.initializeApp({
      projectId: args.project || process.env.FIREBASE_PROJECT_ID || 'demo-program-operator',
    });
  } else {
    admin.initializeApp();
  }

  const auth = admin.auth();
  const db = admin.firestore();

  let user;
  try {
    user = await auth.getUserByEmail(email);
    console.log(`Utilizatorul ${email} există deja în Firebase Auth (UID: ${user.uid}).`);
  } catch {
    user = await auth.createUser({
      email,
      password,
      displayName,
    });
    console.log(`Utilizator creat în Firebase Auth (UID: ${user.uid}).`);
  }

  await db.collection('authorizedUsers').doc(user.uid).set(
    {
      email,
      displayName,
      role: 'staff',
      active: true,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log(`Utilizatorul ${email} a fost autorizat în colecția authorizedUsers/${user.uid}.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Eroare la crearea utilizatorului autorizat:', err);
  process.exit(1);
});
