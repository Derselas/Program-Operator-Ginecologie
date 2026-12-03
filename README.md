# Program operator – Obstetrică și Ginecologie

Aplicație web în limba română pentru personalul care întocmește, actualizează și tipărește programul zilnic al blocului operator de Obstetrică și Ginecologie.

Construită cu **React + TypeScript (Vite)**, **Firebase Authentication**, **Cloud Firestore**, **Cloud Functions for Firebase** și **Firebase Hosting**.

---

## Funcționalități principale

1. **Programul zilei** – afișare implicită pe ziua curentă, selector de dată, butoane rapide „Astăzi” și „Mâine”, tabel lat cu cele 6 coloane obligatorii (`Nr. crt.`, `Nume și prenume pacientă`, `Vârsta`, `Diagnostic`, `Operație`, `Echipa operatorie`), reordonare sus/jos cu renumerotare automată, vizibilitate integrală pentru texte lungi.
2. **Adăugare, editare, reprogramare și anulare cazuri** – catalog reutilizabil pe tipuri și proceduri (cu creare pe loc din formular, fără pierderea datelor introduse), păstrarea formulării salvate pe programele anterioare chiar dacă denumirea din catalog este editată ulterior, istoric de audit (cine a creat/modificat și când).
3. **Profilurile medicilor** – pagină dedicată „Medici” (nume, prenume, titulatură afișată, e-mail profesional), căutare și selecție individuală în formular, desemnare operator principal (afișat primul), adăugare medic pe loc. Medicii nu au nevoie de cont de acces în aplicație.
4. **Notificare automată prin e-mail cu o zi înainte** – rulează pe server (Cloud Functions, fus orar `Europe/Bucharest`, ora inițială configurabilă `16:00`), trimite un singur mesaj agregat per medic fără date clinice sau nume de paciente, trimite actualizări automate medicilor afectați dacă programul se modifică ulterior, previne duplicatele și include **Mod de test** cu adresă de test configurabilă.
5. **Tipărire A4 peisaj** – previzualizare fidelă și tipărire alb-negru / salvare PDF conform șablonului (`PROGRAM OPERATOR`, data `ZZ/LL/AAAA`, antet repetat pe paginile lungi, fără împărțirea rândurilor între pagini, două zone configurabile pentru semnătură și parafă pe ultima pagină).
6. **Acces securizat** – autentificare individuală cu e-mail și parolă, rol unic de personal autorizat (`authorizedUsers`) verificat atât în aplicație, cât și în regulile Firestore (`firestore.rules`).

---

## 1. Cum pornesc aplicația local pe Mac (pas cu pas)

### Cerințe preliminare pe Mac
1. **Node.js 22** (LTS): descărcați de pe [nodejs.org](https://nodejs.org/) sau instalați cu Homebrew:
   ```bash
   brew install node@22
   ```
2. **Java 21** (necesar doar pentru rularea locală a emulatorului Firestore):
   ```bash
   brew install openjdk@21
   ```
   După instalare, rulați comanda afișată de Homebrew pentru a lega `openjdk@21` în sistem (sau adăugați în `~/.zshrc`):
   ```bash
   export PATH="/opt/homebrew/opt/openjdk@21/bin:$PATH"
   ```

### Instalare și pornire locală
Deschideți aplicația **Terminal** pe Mac în folderul proiectului și urmați pașii:

1. **Instalați pachetele necesare** (o singură dată):
   ```bash
   npm install
   npm --prefix functions install
   ```

2. **Porniți emulatorii Firebase** (în prima fereastră de Terminal):
   ```bash
   npm run emulators
   ```
   Așteptați până apare mesajul `All emulators ready!`. Interfața de control a emulatorilor va fi disponibilă la `http://localhost:4000`.

3. **Încărcați datele demonstrative fictive și primul utilizator** (într-o a doua fereastră de Terminal):
   ```bash
   npm run seed
   ```
   Această comandă creează automat:
   - contul de test `programare@exemplu.ro` / `ParolaDemo2026!`;
   - 4 medici fictivi (`Dr. Exemplu A` ... `Dr. Exemplu D`);
   - catalogul inițial de tipuri și proceduri;
   - o pacientă demonstrativă pentru ziua de astăzi;
   - modul de test activat pentru notificări (`test-notificari@exemplu.ro`).

4. **Porniți aplicația web** (în a doua fereastră de Terminal):
   ```bash
   npm run dev
   ```
   Deschideți browserul la adresa afișată (de regulă `http://localhost:5173`) și autentificați-vă cu datele precompletate.

> **Notă:** În modul local fără server SMTP configurat, notificările sunt procesate de Cloud Functions în mod **Simulat local** și pot fi inspectate complet (destinatar, subiect, conținut) direct în pagina **Setări și notificări**.

---

## 2. Cum creez primul utilizator autorizat

Accesul în aplicație necesită două lucruri: cont în **Firebase Authentication** și înregistrarea lui ca personal autorizat în colecția Firestore `authorizedUsers/{UID}`.

### A. În mediul local (Emulator)
Rulați comanda (cu emulatorii porniți):
```bash
npm run create-user -- --email "asistent@spital.ro" --password "ParolaPuternica123!" --name "Asistent Programare" --emulator
```

### B. În Firebase (producție) – varianta cea mai simplă din interfața web
1. Intrați în [Firebase Console](https://console.firebase.google.com/) → proiectul dvs.
2. Deschideți **Build → Authentication → Sign-in method** și activați **Email/Password**.
3. La fila **Users**, apăsați **Add user**, introduceți adresa de e-mail și parola colegului autorizat și copiați **User UID** generat.
4. Deschideți **Build → Firestore Database**, creați colecția `authorizedUsers` și adăugați un document cu **Document ID = User UID** copiat anterior, având câmpurile:
   - `email` (string): adresa de e-mail a utilizatorului
   - `displayName` (string): numele afișat (ex. `Asistent Coordonator`)
   - `role` (string): `staff`
   - `active` (boolean): `true`

*(Alternativ, puteți rula scriptul `npm run create-user -- --email "..." --password "..." --name "..."` având variabila `GOOGLE_APPLICATION_CREDENTIALS` setată spre cheia de cont de serviciu Firebase.)*

---

## 3. Cum configurez expeditorul e-mailurilor (SMTP)

Notificările sunt trimise de pe server prin `nodemailer` (din folderul `functions/`). Aveți nevoie de un cont SMTP (de exemplu un cont instituțional, un furnizor dedicat precum Brevo / Resend / Mailgun sau un cont Gmail cu **Parolă de aplicație / App Password**).

1. Copiați fișierul model:
   ```bash
   cp functions/.env.example functions/.env
   ```
2. Completați în `functions/.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=adresa-expeditor@exemplu.ro
   SMTP_PASS=parola-de-aplicatie-smtp
   SMTP_FROM="Bloc Operator Obstetrică-Ginecologie <adresa-expeditor@exemplu.ro>"
   ```
   - Pentru **Gmail**, activați autentificarea în doi pași (2FA) pe contul expeditor și generați o **Parolă de aplicație** (16 caractere) din contul Google → Securitate → Parole pentru aplicații. Nu folosiți parola obișnuită a contului.
3. **Recomandare înainte de trecerea în producție:** păstrați bifat **Modul de test** în pagina **Setări și notificări** și introduceți adresa dvs. de test în câmpul „Adresă e-mail de test”. După ce confirmați că mesajele ajung corect, debifați Modul de test și salvați.

---

## 4. Ce servicii Firebase necesită activarea facturării (planul Blaze)

Firebase oferă două planuri: **Spark (gratuit, fără card)** și **Blaze (pay-as-you-go, cu cote gratuite lunare incluse)**.

| Serviciu folosit de aplicație | Necesită planul Blaze? | Explicație pentru un începător |
|---|---|---|
| **Firebase Authentication** (Email/Parolă) | Nu (disponibil și pe Spark) | Gratuit până la 50.000 utilizatori activi/lună. |
| **Cloud Firestore** (baza de date) | Nu (disponibil și pe Spark) | Cotă gratuită zilnică generoasă (50.000 citiri / 20.000 scrieri pe zi). |
| **Firebase Hosting** (publicarea site-ului) | Nu (disponibil și pe Spark) | Cotă gratuită de 10 GB stocare și 360 MB/zi transfer. |
| **Cloud Functions for Firebase (v2)** + **Cloud Scheduler** (trimiterea automată a e-mailurilor pe server când aplicația este închisă) | **DA – necesită activarea planului Blaze** | Publicarea funcțiilor de server și a jobului programat (`scheduledDailyNotifications` și `onCaseWritten`) folosește Cloud Run, Cloud Build, Artifact Registry și Cloud Scheduler, disponibile doar pe planul Blaze. |

> **Cost estimat pe planul Blaze:** Pentru o secție de spital (câteva zeci de operații pe zi), consumul lunar se încadrează de regulă în **cotele gratuite ale planului Blaze** (sau costă sub 1–2 USD/lună). Este recomandat să setați o **alertă de buget** (ex. 5 USD/lună) în Google Cloud Billing.

---

## 5. Cum public aplicația (Firebase Hosting + Firestore + Functions)

1. Creați un proiect nou în [Firebase Console](https://console.firebase.google.com/), activați **Authentication (Email/Password)**, **Firestore Database** (alegeți regiunea `europe-west1` sau `eur3`), și treceți proiectul pe planul **Blaze** (pentru Cloud Functions).
2. Din **Project Settings → General → Your apps**, adăugați o aplicație Web (`</>`) și copiați datele de configurare.
3. Creați fișierul `.env` în rădăcina proiectului pornind de la `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Completați valorile reale `VITE_FIREBASE_*` și setați:
   ```env
   VITE_USE_EMULATORS=false
   ```
4. Autentificați CLI-ul Firebase și selectați proiectul dvs.:
   ```bash
   npx firebase login
   npx firebase use --add
   ```
   *(Selectați proiectul creat în Firebase Console și setați aliasul `default`.)*
5. Compilați aplicația și publicați totul (Hosting, reguli Firestore, indecși și Cloud Functions):
   ```bash
   npm run build
   npx firebase deploy
   ```
6. După finalizare, terminalul va afișa adresa publică (`Hosting URL`, ex. `https://proiectul-tau.web.app`). Creați primul utilizator autorizat (Secțiunea 2.B) și configurați semnăturile și ora notificărilor în pagina **Setări și notificări**.

---

## 6. Varianta 100% GRATUITĂ (fără card / fără planul Blaze) – GitHub Actions + Gmail + WhatsApp

Dacă nu doriți să activați planul Blaze pe Firebase, puteți folosi **planul gratuit Firebase Spark** (pentru Authentication, Firestore și Hosting) împreună cu workflow-ul inclus [`.github/workflows/daily-notifications.yml`](.github/workflows/daily-notifications.yml), care trimite automat e-mailurile de pe serverele GitHub **gratuit, inclusiv când aplicația este închisă**:

1. **Publicați aplicația fără Cloud Functions** (rămâneți pe planul gratuit Spark):
   ```bash
   npm run build
   npx firebase deploy --only hosting,firestore
   ```
2. **Generați cheia Firebase Service Account:**
   - În Firebase Console → **Project Settings → Service accounts** → apăsați **Generate new private key** (se descarcă un fișier `.json`).
3. **Adăugați secretele în GitHub:**
   - Deschideți repository-ul pe GitHub → **Settings → Secrets and variables → Actions → New repository secret** și adăugați:
     - `FIREBASE_SERVICE_ACCOUNT_JSON` — întregul conținut al fișierului `.json` descărcat la pasul 2;
     - `SMTP_HOST` — ex. `smtp.gmail.com`;
     - `SMTP_PORT` — `587`;
     - `SMTP_SECURE` — `false`;
     - `SMTP_USER` — adresa Gmail (sau Brevo) folosită ca expeditor;
     - `SMTP_PASS` — **Parola de aplicație** (16 caractere, generată din Google Account → Securitate → Parole pentru aplicații);
     - `SMTP_FROM` — `"Bloc Operator Obstetrică-Ginecologie <adresa-dvs@gmail.com>"`.
4. **Cum funcționează automat:**
   - GitHub Actions rulează automat la fiecare 15 minute între orele 14:00 și 23:45 (ora României), verifică ora configurată în aplicație (implicit `16:00`), trimite o singură notificare pe medic pentru mâine și trimite actualizări doar medicilor afectați dacă programul se modifică ulterior.
   - Puteți testa oricând și manual din fila **Actions → Notificări automate prin e-mail → Run workflow**.
5. **WhatsApp cu 1 click (100% gratuit):**
   - Completați câmpul opțional **Telefon WhatsApp** în pagina **Medici**.
   - În pagina **Setări și notificări**, secțiunea **Notificare rapidă pe WhatsApp (1 click, gratuit)** afișează fiecare medic programat cu numărul de intervenții și butonul **„Trimite pe WhatsApp”**, care deschide WhatsApp cu mesajul deja pregătit (fără date despre paciente).

