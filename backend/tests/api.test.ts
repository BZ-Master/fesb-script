/**
 * Automatski test API-ja prema zahtjevima iz specifikacije (FZ-01 – FZ-19).
 * Pokretanje (poslužitelj mora raditi): npm run test:api
 * Test stvara vlastite privremene korisnike i skripte te ih na kraju briše.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();
const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api`;

let passed = 0;
async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✔ ${name}`);
  } catch (e) {
    console.error(`  ✘ ${name}\n    ${(e as Error).message}`);
    process.exitCode = 1;
    throw e;
  }
}

async function api(path: string, opts: { method?: string; token?: string; json?: unknown; form?: FormData } = {}) {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, {
    method: opts.method || 'GET',
    headers,
    body: opts.form ?? (opts.json !== undefined ? JSON.stringify(opts.json) : undefined),
  });
  const text = await res.text();
  let body: any = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* datoteka */
  }
  return { status: res.status, body, headers: res.headers };
}

const tiny = (content: string) => Buffer.from(`%PDF-1.4\n% ${content}\n%%EOF\n`, 'latin1');

function scriptForm(fields: Record<string, string>, file?: { name: string; data: Buffer }) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  if (file) fd.append('file', new Blob([new Uint8Array(file.data)]), file.name);
  return fd;
}

async function main() {
  const rnd = crypto.randomBytes(3).toString('hex');
  const pw = crypto.randomBytes(9).toString('base64url');
  const created: { scriptIds: number[] } = { scriptIds: [] };

  console.log(`API test na ${BASE}`);

  let userA = '', userB = '', admin = '';
  let courseId = 0, degreeCode = 0, semester = 0;
  let scriptId = 0;

  await step('FZ-10 hijerarhija smjer → semestar → kolegij', async () => {
    const r = await api('/degrees');
    assert.equal(r.status, 200);
    assert.ok(r.body.length > 0);
    const d = r.body[0];
    degreeCode = d.code;
    semester = d.semesters[0].semester;
    courseId = d.semesters[0].courses[0].id;
  });

  await step('FZ-01 registracija (validacija + jedinstvenost)', async () => {
    assert.equal((await api('/auth/register', { method: 'POST', json: { username: 'x', email: 'a@b.c', password: pw } })).status, 400);
    const a = await api('/auth/register', { method: 'POST', json: { username: `test_a_${rnd}`, email: `a_${rnd}@test.hr`, password: pw } });
    assert.equal(a.status, 201, JSON.stringify(a.body));
    userA = a.body.token;
    assert.equal(a.body.user.admin, false);
    const dup = await api('/auth/register', { method: 'POST', json: { username: `TEST_A_${rnd}`, email: `x_${rnd}@test.hr`, password: pw } });
    assert.equal(dup.status, 409);
    const b = await api('/auth/register', { method: 'POST', json: { username: `test_b_${rnd}`, email: `b_${rnd}@test.hr`, password: pw } });
    userB = b.body.token;
  });

  await step('FZ-01 prijava korisničkim imenom i e-mailom', async () => {
    assert.equal((await api('/auth/login', { method: 'POST', json: { identifier: `test_a_${rnd}`, password: pw } })).status, 200);
    assert.equal((await api('/auth/login', { method: 'POST', json: { identifier: `a_${rnd}@test.hr`, password: pw } })).status, 200);
    assert.equal((await api('/auth/login', { method: 'POST', json: { identifier: `test_a_${rnd}`, password: 'kriva-lozinka' } })).status, 401);
  });

  if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) {
    await step('FZ-02 prijava administratora', async () => {
      const r = await api('/auth/login', { method: 'POST', json: { identifier: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD } });
      assert.equal(r.status, 200);
      assert.equal(r.body.user.admin, true);
      admin = r.body.token;
    });
  }

  await step('FZ-09 gost ne može učitati skriptu', async () => {
    const r = await api('/scripts', { method: 'POST', form: scriptForm({ title: 'Gost', description: 'Ne smije proći', courseId: String(courseId) }, { name: 'a.pdf', data: tiny('x') }) });
    assert.equal(r.status, 401);
  });

  await step('FZ-05 obvezan opis, dopušteni formati i provjera sadržaja', async () => {
    const noDesc = await api('/scripts', { method: 'POST', token: userA, form: scriptForm({ title: 'Bez opisa', description: '', courseId: String(courseId) }, { name: 'a.pdf', data: tiny('x') }) });
    assert.equal(noDesc.status, 400);
    const badExt = await api('/scripts', { method: 'POST', token: userA, form: scriptForm({ title: 'Krivi format', description: 'Opis od barem deset znakova', courseId: String(courseId) }, { name: 'a.exe', data: tiny('x') }) });
    assert.equal(badExt.status, 400);
    const fake = await api('/scripts', { method: 'POST', token: userA, form: scriptForm({ title: 'Lažni PDF', description: 'Opis od barem deset znakova', courseId: String(courseId) }, { name: 'a.pdf', data: Buffer.from('nije pdf') }) });
    assert.equal(fake.status, 400);
  });

  await step('FZ-05 ograničenje veličine 10 MB', async () => {
    const big = Buffer.concat([tiny('x'), Buffer.alloc(10 * 1024 * 1024 + 10)]);
    const r = await api('/scripts', { method: 'POST', token: userA, form: scriptForm({ title: 'Prevelika', description: 'Opis od barem deset znakova', courseId: String(courseId) }, { name: 'big.pdf', data: big }) });
    assert.equal(r.status, 400);
    assert.match(r.body.error, /10 MB/);
  });

  await step('FZ-05 / FZ-07 učitavanje skripte i prikaz podataka', async () => {
    const r = await api('/scripts', {
      method: 'POST',
      token: userA,
      form: scriptForm({ title: `Test skripta ${rnd}`, description: 'Test opis skripte za automatski test.', courseId: String(courseId) }, { name: 'Bilješke_čćžšđ.pdf', data: tiny('test') }),
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    scriptId = r.body.id;
    created.scriptIds.push(scriptId);
    assert.equal(r.body.author.username, `test_a_${rnd}`);
    assert.equal(r.body.course.id, courseId);
    assert.equal(r.body.file.name, 'Bilješke_čćžšđ.pdf');
    assert.ok(r.body.uploadDate);
    assert.equal(r.body.canEdit, true);
  });

  await step('FZ-11 / FZ-12 pretraga, filtriranje i sortiranje', async () => {
    const r = await api(`/scripts?degree=${degreeCode}&semester=${semester}&course=${courseId}&search=${rnd}&sort=title_asc`);
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 1);
    assert.equal(r.body.items[0].id, scriptId);
    const none = await api(`/scripts?search=${rnd}&course=999999`);
    assert.equal(none.body.total, 0);
    for (const sort of ['newest', 'oldest', 'title_asc', 'title_desc', 'downloads', 'rating']) {
      assert.equal((await api(`/scripts?sort=${sort}`)).status, 200);
    }
  });

  await step('FZ-04 tuđu skriptu nije moguće urediti ni obrisati', async () => {
    const edit = await api(`/scripts/${scriptId}`, { method: 'PUT', token: userB, form: scriptForm({ title: 'Hack', description: 'Pokušaj izmjene tuđe skripte', courseId: String(courseId) }) });
    assert.equal(edit.status, 403);
    assert.equal((await api(`/scripts/${scriptId}`, { method: 'DELETE', token: userB })).status, 403);
  });

  await step('FZ-04 uređivanje vlastite skripte', async () => {
    const r = await api(`/scripts/${scriptId}`, { method: 'PUT', token: userA, form: scriptForm({ title: `Test skripta ${rnd} (v2)`, description: 'Izmijenjeni opis skripte.', courseId: String(courseId) }) });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.match(r.body.title, /\(v2\)/);
  });

  await step('FZ-06 / FZ-08 / NZ-09 preuzimanje (i gost) i brojač', async () => {
    const before = (await api(`/scripts/${scriptId}`)).body.downloads;
    const dl = await api(`/scripts/${scriptId}/download`);
    assert.equal(dl.status, 200);
    assert.match(dl.headers.get('content-disposition') || '', /attachment/);
    assert.equal(dl.headers.get('content-type'), 'application/pdf');
    await api(`/scripts/${scriptId}/download`);
    const after = (await api(`/scripts/${scriptId}`)).body.downloads;
    assert.equal(after, before + 2);
  });

  await step('FZ-14 / FZ-15 / FZ-16 / NZ-10 ocjenjivanje i prosjek', async () => {
    assert.equal((await api(`/scripts/${scriptId}/rating`, { method: 'PUT', json: { value: 5 } })).status, 401);
    assert.equal((await api(`/scripts/${scriptId}/rating`, { method: 'PUT', token: userA, json: { value: 6 } })).status, 400);
    let r = await api(`/scripts/${scriptId}/rating`, { method: 'PUT', token: userA, json: { value: 5 } });
    assert.equal(r.body.avgRating, 5);
    r = await api(`/scripts/${scriptId}/rating`, { method: 'PUT', token: userB, json: { value: 2 } });
    assert.equal(r.body.avgRating, 3.5);
    assert.equal(r.body.ratingCount, 2);
    r = await api(`/scripts/${scriptId}/rating`, { method: 'PUT', token: userB, json: { value: 4 } }); // izmjena
    assert.equal(r.body.avgRating, 4.5);
    assert.equal(r.body.ratingCount, 2);
    r = await api(`/scripts/${scriptId}/rating`, { method: 'DELETE', token: userB });
    assert.equal(r.body.avgRating, 5);
    assert.equal(r.body.ratingCount, 1);
    const detail = await api(`/scripts/${scriptId}`, { token: userA });
    assert.equal(detail.body.myRating, 5);
  });

  await step('FZ-13 omiljene skripte', async () => {
    assert.equal((await api(`/scripts/${scriptId}/favorite`, { method: 'POST', token: userB })).status, 200);
    assert.equal((await api(`/scripts/${scriptId}/favorite`, { method: 'POST', token: userB })).status, 200); // idempotentno
    let favs = await api('/scripts/favorites', { token: userB });
    assert.equal(favs.body.length, 1);
    assert.equal(favs.body[0].isFavorite, true);
    await api(`/scripts/${scriptId}/favorite`, { method: 'DELETE', token: userB });
    favs = await api('/scripts/favorites', { token: userB });
    assert.equal(favs.body.length, 0);
    await api(`/scripts/${scriptId}/favorite`, { method: 'POST', token: userB });
  });

  let commentId = 0;
  await step('FZ-17 / FZ-18 komentari s autorom i datumom', async () => {
    assert.equal((await api(`/scripts/${scriptId}/comments`, { method: 'POST', json: { text: 'gost' } })).status, 401);
    const r = await api(`/scripts/${scriptId}/comments`, { method: 'POST', token: userB, json: { text: 'Odlična skripta!' } });
    assert.equal(r.status, 201);
    commentId = r.body.id;
    const list = await api(`/scripts/${scriptId}/comments`);
    assert.equal(list.body[0].author.username, `test_b_${rnd}`);
    assert.ok(list.body[0].publishDate);
  });

  await step('FZ-19 / NZ-07 uređivanje i brisanje samo vlastitih komentara', async () => {
    assert.equal((await api(`/comments/${commentId}`, { method: 'PUT', token: userA, json: { text: 'tuđi' } })).status, 403);
    assert.equal((await api(`/comments/${commentId}`, { method: 'DELETE', token: userA })).status, 403);
    const r = await api(`/comments/${commentId}`, { method: 'PUT', token: userB, json: { text: 'Odlična skripta! (uređeno)' } });
    assert.equal(r.status, 200);
    assert.ok(r.body.editDate);
  });

  if (admin) {
    await step('FZ-03 / FZ-19 administrator upravlja svim komentarima i materijalima', async () => {
      assert.equal((await api('/admin/stats', { token: userA })).status, 403);
      assert.equal((await api('/admin/stats', { token: admin })).status, 200);
      const c = await api(`/scripts/${scriptId}/comments`, { method: 'POST', token: userA, json: { text: 'Neprimjeren komentar' } });
      assert.equal((await api(`/comments/${c.body.id}`, { method: 'DELETE', token: admin })).status, 204);
      const edit = await api(`/scripts/${scriptId}`, { method: 'PUT', token: admin, form: scriptForm({ title: `Test skripta ${rnd} (admin)`, description: 'Administrator je uredio opis.', courseId: String(courseId) }) });
      assert.equal(edit.status, 200);
    });
  }

  await step('FZ-04 brisanje skripte briše i komentare, ocjene i favorite', async () => {
    assert.equal((await api(`/scripts/${scriptId}`, { method: 'DELETE', token: userA })).status, 204);
    assert.equal((await api(`/scripts/${scriptId}`)).status, 404);
    assert.equal((await api(`/scripts/${scriptId}/download`)).status, 404);
    assert.equal((await api('/scripts/favorites', { token: userB })).body.length, 0);
    assert.equal((await api(`/comments/${commentId}`, { method: 'DELETE', token: userB })).status, 404);
    created.scriptIds = [];
  });

  if (admin) {
    await step('Čišćenje testnih korisnika', async () => {
      const users = (await api('/admin/users', { token: admin })).body as { id: number; username: string }[];
      for (const u of users.filter((u) => u.username.endsWith(rnd))) {
        assert.equal((await api(`/admin/users/${u.id}`, { method: 'DELETE', token: admin })).status, 204);
      }
    });
  }

  console.log(`\nSvi testovi prošli (${passed}).`);
}

main().catch(() => {
  console.error(`\nTest nije prošao (prošlo ${passed}).`);
  process.exitCode = 1;
});
