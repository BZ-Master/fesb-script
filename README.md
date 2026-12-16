# FESB/SCRIPT

FESB SCRIPT je web aplikacija za dijeljenje fakultetskih skripti koja na jednom mjestu omogućuje pregledavanje, preuzimanje i dijeljenje nastavnih materijala.
Materijali mogu biti skripte, prezentacije, zbirke zadataka i drugi materijali za pripremu kolokvija i ispita. Korisnicima se omogućava filtriranje skripti i spremanje u favorite. Prijavljeni korisnici mogu učitavati materijale i ostavljati recenzije na materijalima, dok administratori mogu uređivati i brisati sve materijale.

## Struktura

| Mapa | Sadržaj |
|------|---------|
| `fesb-script/` | Klijent – React + TypeScript + Vite, Tailwind CSS + daisyUI (jednostranična aplikacija) |
| `backend/` | Poslužitelj – Node.js + Express + TypeScript, Prisma ORM, PostgreSQL |
| `backend/prisma/schema.prisma` | Model baze prema dokumentu *Okvir za modeliranje* (User, Degree, Course, Script, File, FavoriteScript, Rating, Comment) |
| Supabase Storage (spremnik `skripte`) | Pohrana učitanih datoteka; bez `SUPABASE_URL`/`SUPABASE_SERVICE_KEY` u `.env` koristi se lokalna mapa `backend/uploads/` |
| `backend/tests/api.test.ts` | Automatski test API-ja za zahtjeve FZ-01 – FZ-19 |

## Pokretanje (razvoj)

Potrebno: **Node.js 20+**. Za bazu: ili instaliran **PostgreSQL**, ili ugrađena razvojna baza (PGlite, bez instalacije).

### 1. Instalacija paketa

```bash
cd backend && npm install
cd ../fesb-script && npm install
```

### 2. Postavke (`backend/.env`)

Kopirajte `backend/.env.example` u `backend/.env` i upišite vrijednosti:

- `DATABASE_URL` – veza na bazu (vidi korak 3)
- `JWT_SECRET` – nasumičan niz od barem 32 znaka:
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` – prvi administrator
- `SEED_DEMO=true` i `DEMO_PASSWORD` – ako želite primjere skripti za isprobavanje

### 3. Baza podataka

**A) Lokalni PostgreSQL** (preporučeno; okvir za modeliranje predviđa PostgreSQL)

1. Pokrenite PostgreSQL servis (Windows: *Services* → `postgresql-x64-18` → *Start*).
2. Otvorite **pgAdmin 4** → *Servers* → *PostgreSQL 18* (lozinka korisnika `postgres` postavljena pri instalaciji).
3. Desni klik na *Databases* → *Create* → *Database…* → naziv `fesb_script` → *Save*.
4. U `backend/.env` postavite:
   `DATABASE_URL="postgresql://postgres:VASA_LOZINKA@localhost:5432/fesb_script?schema=public"`

**B) Razvojna baza bez instalacije (PGlite)** – u zasebnom terminalu:

```bash
cd backend && npm run db:dev
```
i u `.env`:
`DATABASE_URL="postgresql://postgres:postgres@localhost:5433/postgres?sslmode=disable&connection_limit=1&pgbouncer=true"`

### 4. Stvaranje tablica i početnih podataka

```bash
cd backend
npm run db:setup      # = prisma migrate deploy + seed (smjerovi, kolegiji, administrator)
```

### 5. Pokretanje

```bash
cd backend && npm run dev        # API na http://localhost:5000
cd fesb-script && npm run dev    # aplikacija na http://localhost:5173
```

Testovi API-ja (poslužitelj mora raditi): `cd backend && npm run test:api`

## Produkcija

```bash
cd fesb-script && npm run build      # izgrađeni klijent u fesb-script/dist
cd ../backend && npm run build && NODE_ENV=production npm start
```

Poslužitelj tada isporučuje i klijent (sve na jednom portu). Ispred poslužitelja treba postaviti HTTPS (npr. reverse proxy), kako predviđa okvir za modeliranje.

## Pokrivenost zahtjeva

| Zahtjev | Gdje |
|---------|------|
| FZ-01, FZ-02 prijava/registracija, tri uloge | `routes/auth.ts`, `middlewares/auth.ts`, stranice *Prijava* / *Registracija* / *Nastavi kao gost* |
| FZ-03, FZ-04 upravljanje materijalima i ovlasti | `routes/scripts.ts` (`canManage`), *Administracija* |
| FZ-05 obvezan opis, .pdf/.docx/.pptx, najviše 10 MB | `lib/files.ts` (provjera nastavka **i** sadržaja datoteke), obrazac *Učitaj skriptu* |
| FZ-06 – FZ-08 preuzimanje, prikaz podataka, broj preuzimanja | `GET /api/scripts/:id/download`, stranica skripte |
| FZ-09 – FZ-12 gosti, hijerarhija smjer → semestar → kolegij, pretraga, sortiranje | `GET /api/degrees`, `GET /api/scripts`, *Početna*, *Sve skripte* |
| FZ-13 omiljene skripte | `/api/scripts/:id/favorite`, *Profil → Omiljene skripte* |
| FZ-14 – FZ-16 ocjene 1–5, prosjek, izmjena | `PUT/DELETE /api/scripts/:id/rating` (+ `CHECK` u bazi) |
| FZ-17 – FZ-19 komentari | `/api/scripts/:id/comments`, `/api/comments/:id` |
| NZ-04 prilagodba zaslonu, NZ-05 poruke | responzivno sučelje, obavijesti o uspjehu/pogrešci |
