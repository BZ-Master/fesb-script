// JSON "database" API, mounted as a Vite middleware (dev server and `vite preview`).
// Data lives in ./db/*.json, uploaded files in ./db/uploads/.
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { basename, extname, join } from 'node:path'
import type { Connect, Plugin } from 'vite'
import type { Program, Script, SessionUser } from '../types'

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB (FZ-05)

const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

interface StoredUser extends SessionUser {
  passwordHash: string
}

type Sessions = Record<string, string> // token -> user id

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// ---------- JSON file storage ----------

let dbDir = ''
const file = (name: string) => join(dbDir, name)
const uploadsDir = () => join(dbDir, 'uploads')

function readJson<T>(name: string): T {
  return JSON.parse(readFileSync(file(name), 'utf-8')) as T
}

function writeJson(name: string, data: unknown) {
  const tmp = `${file(name)}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf-8')
  renameSync(tmp, file(name)) // atomic replace
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const expected = Buffer.from(hash, 'hex')
  const actual = scryptSync(password, salt, expected.length)
  return timingSafeEqual(expected, actual)
}

function ensureDb() {
  mkdirSync(uploadsDir(), { recursive: true })
  if (!existsSync(file('programs.json'))) throw new Error('db/programs.json is missing')
  if (!existsSync(file('scripts.json'))) writeJson('scripts.json', [])
  if (!existsSync(file('sessions.json'))) writeJson('sessions.json', {})
  if (!existsSync(file('users.json'))) {
    const seed: StoredUser[] = [
      { id: 'u-admin', username: 'admin', email: 'admin@fesb.hr', role: 'admin', passwordHash: hashPassword('admin123') },
      { id: 'u-demo', username: 'demo', email: 'demo@fesb.hr', role: 'user', passwordHash: hashPassword('demo123') },
    ]
    writeJson('users.json', seed)
  }
}

// ---------- helpers ----------

function send(res: ServerResponse, status: number, body?: unknown) {
  if (body === undefined) {
    res.writeHead(status)
    res.end()
    return
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size <= limit) chunks.push(chunk) // keep draining, but stop storing, when too large
    })
    req.on('end', () =>
      size > limit ? reject(new HttpError(413, 'Datoteka je prevelika. Maksimalna veličina je 10 MB.')) : resolve(Buffer.concat(chunks)),
    )
    req.on('error', reject)
  })
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  const raw = await readBody(req, 64 * 1024)
  try {
    return JSON.parse(raw.toString('utf-8')) as T
  } catch {
    throw new HttpError(400, 'Neispravan zahtjev.')
  }
}

const toSession = (u: StoredUser): SessionUser => ({ id: u.id, username: u.username, email: u.email, role: u.role })

function currentUser(req: IncomingMessage): StoredUser | null {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (!token) return null
  const userId = readJson<Sessions>('sessions.json')[token]
  return userId ? (readJson<StoredUser[]>('users.json').find((u) => u.id === userId) ?? null) : null
}

function requireUser(req: IncomingMessage): StoredUser {
  const user = currentUser(req)
  if (!user) throw new HttpError(401, 'Potrebna je prijava.')
  return user
}

function createSession(userId: string): string {
  const token = randomBytes(32).toString('hex')
  const sessions = readJson<Sessions>('sessions.json')
  sessions[token] = userId
  writeJson('sessions.json', sessions)
  return token
}

const canModify = (user: StoredUser, script: Script) => user.role === 'admin' || script.authorId === user.id

const scriptFilePath = (script: Script) => join(uploadsDir(), `${script.id}${extname(script.fileName).toLowerCase()}`)

function courseIds(): Set<string> {
  const programs = readJson<Program[]>('programs.json')
  return new Set(programs.flatMap((p) => p.semesters.flatMap((s) => s.courses.map((c) => c.id))))
}

interface UploadedFile {
  name: string
  data: Buffer
}

/** Metadata comes in the X-Script-Meta header, the raw file in the request body. */
async function parseUpload(req: IncomingMessage, fileRequired: boolean) {
  let meta: { title?: unknown; description?: unknown; courseId?: unknown }
  try {
    meta = JSON.parse(decodeURIComponent(String(req.headers['x-script-meta'] ?? '')))
  } catch {
    throw new HttpError(400, 'Neispravni podaci skripte.')
  }
  const title = typeof meta.title === 'string' ? meta.title.trim() : ''
  const description = typeof meta.description === 'string' ? meta.description.trim() : ''
  const courseId = typeof meta.courseId === 'string' ? meta.courseId : ''
  if (!title || title.length > 120) throw new HttpError(400, 'Naziv skripte je obavezan (najviše 120 znakova).')
  if (!description || description.length > 1000) throw new HttpError(400, 'Opis skripte je obavezan (najviše 1000 znakova).')
  if (!courseIds().has(courseId)) throw new HttpError(400, 'Odabrani kolegij ne postoji.')

  const body = await readBody(req, MAX_FILE_SIZE)
  if (body.length === 0) {
    if (fileRequired) throw new HttpError(400, 'Datoteka je obavezna.')
    return { title, description, courseId, upload: null as UploadedFile | null }
  }

  const name = basename(decodeURIComponent(String(req.headers['x-file-name'] ?? ''))).replace(/[\u0000-\u001f]/g, '').slice(0, 200)
  const ext = extname(name).toLowerCase()
  if (!(ext in MIME_BY_EXT)) throw new HttpError(400, 'Dopušteni formati su samo .pdf, .docx i .pptx.')
  const looksValid = ext === '.pdf' ? body.subarray(0, 4).toString('latin1') === '%PDF' : body.subarray(0, 2).toString('latin1') === 'PK'
  if (!looksValid) throw new HttpError(400, 'Sadržaj datoteke ne odgovara njezinom formatu.')
  return { title, description, courseId, upload: { name, data: body } }
}

// ---------- routes ----------

async function route(req: IncomingMessage, res: ServerResponse, path: string) {
  const method = req.method ?? 'GET'

  // --- auth ---
  if (method === 'POST' && path === '/api/auth/register') {
    const { username = '', email = '', password = '' } = await readJsonBody<Record<string, string>>(req)
    const name = String(username).trim()
    const mail = String(email).trim().toLowerCase()
    if (name.length < 3) throw new HttpError(400, 'Korisničko ime mora imati barem 3 znaka.')
    if (!/^\S+@\S+\.\S+$/.test(mail)) throw new HttpError(400, 'Unesite ispravnu e-mail adresu.')
    if (String(password).length < 6) throw new HttpError(400, 'Lozinka mora imati barem 6 znakova.')
    const users = readJson<StoredUser[]>('users.json')
    if (users.some((u) => u.username.toLowerCase() === name.toLowerCase())) throw new HttpError(409, 'Korisničko ime je već zauzeto.')
    if (users.some((u) => u.email.toLowerCase() === mail)) throw new HttpError(409, 'E-mail adresa je već registrirana.')
    const user: StoredUser = { id: `u-${randomUUID()}`, username: name, email: mail, role: 'user', passwordHash: hashPassword(String(password)) }
    writeJson('users.json', [...users, user])
    return send(res, 201, { user: toSession(user), token: createSession(user.id) })
  }

  if (method === 'POST' && path === '/api/auth/login') {
    const { identifier = '', password = '' } = await readJsonBody<Record<string, string>>(req)
    const id = String(identifier).trim().toLowerCase()
    const user = readJson<StoredUser[]>('users.json').find((u) => u.username.toLowerCase() === id || u.email.toLowerCase() === id)
    if (!user || !verifyPassword(String(password), user.passwordHash)) {
      throw new HttpError(401, 'Pogrešno korisničko ime/e-mail ili lozinka.')
    }
    return send(res, 200, { user: toSession(user), token: createSession(user.id) })
  }

  if (method === 'GET' && path === '/api/auth/me') {
    return send(res, 200, { user: toSession(requireUser(req)) })
  }

  if (method === 'POST' && path === '/api/auth/logout') {
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
    if (token) {
      const sessions = readJson<Sessions>('sessions.json')
      delete sessions[token]
      writeJson('sessions.json', sessions)
    }
    return send(res, 204)
  }

  // --- scripts ---
  if (method === 'GET' && path === '/api/scripts') {
    return send(res, 200, readJson<Script[]>('scripts.json'))
  }

  if (method === 'POST' && path === '/api/scripts') {
    const user = requireUser(req)
    const { title, description, courseId, upload } = await parseUpload(req, true)
    if (!upload) throw new HttpError(400, 'Datoteka je obavezna.')
    const script: Script = {
      id: `s-${randomUUID()}`,
      title,
      description,
      courseId,
      authorId: user.id,
      authorUsername: user.username,
      createdAt: new Date().toISOString(),
      downloads: 0,
      fileName: upload.name,
      fileSize: upload.data.length,
    }
    writeFileSync(scriptFilePath(script), upload.data)
    writeJson('scripts.json', [script, ...readJson<Script[]>('scripts.json')])
    return send(res, 201, script)
  }

  const scriptMatch = /^\/api\/scripts\/([^/]+)(\/download)?$/.exec(path)
  if (scriptMatch) {
    const [, id, download] = scriptMatch
    const scripts = readJson<Script[]>('scripts.json')
    const script = scripts.find((s) => s.id === id)
    if (!script) throw new HttpError(404, 'Skripta ne postoji.')

    // Anyone, including guests, can download (FZ-06).
    if (method === 'GET' && download) {
      const filePath = scriptFilePath(script)
      if (!existsSync(filePath)) throw new HttpError(404, 'Datoteka nije pronađena.')
      writeJson('scripts.json', scripts.map((s) => (s.id === id ? { ...s, downloads: s.downloads + 1 } : s)))
      res.writeHead(200, {
        'Content-Type': MIME_BY_EXT[extname(script.fileName).toLowerCase()] ?? 'application/octet-stream',
        'Content-Length': script.fileSize,
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(script.fileName)}`,
      })
      createReadStream(filePath).pipe(res)
      return
    }

    if (method === 'PUT' && !download) {
      const user = requireUser(req)
      if (!canModify(user, script)) throw new HttpError(403, 'Nemate ovlasti za uređivanje ove skripte.')
      const { title, description, courseId, upload } = await parseUpload(req, false)
      const updated: Script = { ...script, title, description, courseId }
      if (upload) {
        rmSync(scriptFilePath(script), { force: true })
        updated.fileName = upload.name
        updated.fileSize = upload.data.length
        writeFileSync(scriptFilePath(updated), upload.data)
      }
      writeJson('scripts.json', scripts.map((s) => (s.id === id ? updated : s)))
      return send(res, 200, updated)
    }

    if (method === 'DELETE' && !download) {
      const user = requireUser(req)
      if (!canModify(user, script)) throw new HttpError(403, 'Nemate ovlasti za brisanje ove skripte.')
      rmSync(scriptFilePath(script), { force: true })
      // Comments and other data linked to the script would be removed here too (FZ-04).
      writeJson('scripts.json', scripts.filter((s) => s.id !== id))
      return send(res, 204)
    }
  }

  throw new HttpError(404, 'Nepoznata API ruta.')
}

const middleware: Connect.NextHandleFunction = async (req, res, next) => {
  const path = (req.url ?? '/').split('?')[0]
  if (!path.startsWith('/api/')) return next()
  try {
    await route(req, res, path)
  } catch (err) {
    if (err instanceof HttpError) return send(res, err.status, { error: err.message })
    console.error(err)
    send(res, 500, { error: 'Greška na poslužitelju.' })
  }
}

export function jsonDbApi(): Plugin {
  let root = process.cwd()
  const install = (server: { middlewares: Connect.Server }) => {
    dbDir = join(root, 'db')
    ensureDb()
    server.middlewares.use(middleware)
  }
  return {
    name: 'json-db-api',
    configResolved(config) {
      root = config.root
    },
    configureServer: install,
    configurePreviewServer: install,
  }
}
