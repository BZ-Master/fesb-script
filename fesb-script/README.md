# FESB/Script

Frontend (Vite + React + TypeScript + Tailwind CSS + DaisyUI) for sharing student scripts.
All data lives in JSON files in `db/`, served by a small API that runs inside the Vite
dev server (`vite` and `vite preview`) – see `server/api.ts`.

```bash
npm install
npm run dev
```

Demo accounts: `demo / demo123` (registered user), `admin / admin123` (administrator).

## Structure

```
db/           JSON "database"
  programs.json   study programmes → semesters → courses (edit this to change courses)
  users.json      users (scrypt password hashes)
  scripts.json    script metadata
  sessions.json   login tokens
  uploads/        uploaded .pdf/.docx/.pptx files
server/       API middleware that reads/writes db/*.json
components/   UI components
context/      Auth and scripts state
data/         Helpers over db/programs.json
lib/          API client and validation helpers
types/        Shared TypeScript types
src/          App entry (main.tsx, App.tsx, index.css)
```

## Courses

Courses are read from `db/programs.json`. A course can have an optional `code` field
(`{ "id": "rac-s1-c1", "code": "...", "name": "..." }`); when present it is shown as "CODE · Name".
