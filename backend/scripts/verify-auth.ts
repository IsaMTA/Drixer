import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { prisma } from '../src/config/prisma.js';
import { createServer } from 'node:http';
import app from '../src/app.js';

let base = '';
const server = createServer(app);
const tag = `test_${randomUUID().replaceAll('-', '').slice(0, 14)}`;
const password = 'Drixer verification passphrase 2026!';
let checks = 0;
function account(suffix: string) {
  return {email: `${tag}_${suffix}@example.test`, username: `${tag}_${suffix}`,
    password, firstName: 'Prueba', lastName: '', birthday: '1998-06-15', phone: '+52 5512345678'};
}
async function request(path: string, method = 'GET', body?: unknown, cookie = '', expected = 200, origin = 'http://localhost:4200') {
  const response = await fetch(base + path, {method, headers: {'Content-Type': 'application/json',
    'X-Drixer-Client': 'web', Origin: origin, ...(cookie ? {Cookie: cookie} : {})},
    ...(body === undefined ? {} : {body: JSON.stringify(body)})});
  const text = await response.text();
  assert.equal(response.status, expected, `${method} ${path}: unexpected status ${response.status}`);
  checks++;
  return {body: text ? JSON.parse(text) : null, cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '', headers: response.headers};
}
async function main() {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  base = `http://127.0.0.1:${address.port}/api`;
try {
  for (const path of ['/categories', '/clothing-items', '/outfits', '/auth/me']) await request(path, 'GET', undefined, '', 401);
  await request('/auth/login', 'POST', {identifier: 'test', password}, '', 403, 'https://untrusted.example');
  const aData = account('a');
  const bData = account('b');
  assert.equal((await request(`/auth/availability?field=email&value=${encodeURIComponent(aData.email)}`)).body.available, true);
  const a = await request('/auth/register', 'POST', aData, '', 201);
  const b = await request('/auth/register', 'POST', bData, '', 201);
  assert.ok(a.cookie && b.cookie && a.cookie !== b.cookie);
  assert.match(a.headers.get('set-cookie')!, /HttpOnly/i);
  assert.match(a.headers.get('set-cookie')!, /SameSite=Lax/i);
  assert.equal(a.body.passwordHash, undefined);
  assert.equal(a.body.phone, aData.phone);
  assert.equal(a.body.birthday.slice(0, 10), aData.birthday);
  const databaseUser = await prisma.user.findUniqueOrThrow({where: {id: a.body.id}});
  assert.notEqual(databaseUser.passwordHash, password);
  assert.match(databaseUser.passwordHash, /^scrypt-v1\$/);
  assert.equal((await request(`/auth/availability?field=username&value=${aData.username.toUpperCase()}`)).body.available, false);
  assert.equal((await request(`/auth/availability?field=email&value=${encodeURIComponent(aData.email.toUpperCase())}`)).body.available, false);
  const duplicate = await request('/auth/register', 'POST', {...aData, username: account('other').username}, '', 409);
  assert.equal(duplicate.body.field, 'email');
  assert.equal((await request('/auth/register', 'POST', {...aData, email: account('other').email}, '', 409)).body.field, 'username');
  await request('/auth/register', 'POST', {...account('invalid'), birthday: '2999-01-01'}, '', 400);
  await request('/auth/register', 'POST', {...account('invalid'), phone: 'not-a-phone'}, '', 400);
  await request('/auth/register', 'POST', {...account('invalid'), password: 'short'}, '', 400);
  const raceData = account('race');
  const race = await Promise.all([201, 409].map(async () => {
    const response = await fetch(`${base}/auth/register`, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Drixer-Client': 'web'}, body: JSON.stringify(raceData)});
    await response.text(); return response.status;
  }));
  assert.deepEqual(race.sort(), [201, 409]); checks += 2;

  const aCategories = (await request('/categories', 'GET', undefined, a.cookie)).body;
  const bCategories = (await request('/categories', 'GET', undefined, b.cookie)).body;
  assert.equal(aCategories.length, 12); assert.equal(bCategories.length, 12);
  assert.ok(aCategories.every((cat: {id: string}) => !bCategories.some((other: {id: string}) => other.id === cat.id)));
  for (const cookie of [a.cookie, b.cookie]) {
    assert.deepEqual((await request('/clothing-items', 'GET', undefined, cookie)).body, []);
    assert.deepEqual((await request('/outfits', 'GET', undefined, cookie)).body, []);
  }
  const aTop = aCategories.find((cat: {type: string}) => cat.type === 'TOP');
  const aBottom = aCategories.find((cat: {type: string}) => cat.type === 'BOTTOM');
  const aShoes = aCategories.find((cat: {type: string}) => cat.type === 'FOOTWEAR');
  for (const [method, body] of [['GET', undefined], ['PATCH', {name: 'Intrusion', type: 'TOP'}], ['DELETE', undefined]] as const) {
    await request(`/categories/${aTop.id}`, method, body, b.cookie, 404);
  }
  const garmentInput = {name: 'Prueba privada', categoryId: aTop.id, color: 'Azul', status: 'CLEAN', seasons: ['SUMMER'], styles: ['CASUAL'], imageUrl: null};
  await request('/clothing-items', 'POST', garmentInput, b.cookie, 400);
  const garments: string[] = [];
  for (const category of [aTop, aBottom, aShoes]) garments.push((await request('/clothing-items', 'POST', {...garmentInput, categoryId: category.id}, a.cookie, 201)).body.id);
  for (const [method, body] of [['GET', undefined], ['PATCH', {color: 'Rojo'}], ['DELETE', undefined]] as const) {
    await request(`/clothing-items/${garments[0]}`, method, body, b.cookie, 404);
  }
  const outfitInput = {name: 'Outfit privado', clothingItemIds: garments, season: 'SUMMER', style: 'CASUAL'};
  await request('/outfits', 'POST', outfitInput, b.cookie, 400);
  const outfit = (await request('/outfits', 'POST', outfitInput, a.cookie, 201)).body;
  for (const [method, body] of [['GET', undefined], ['PATCH', {name: 'Intrusion'}], ['DELETE', undefined]] as const) {
    await request(`/outfits/${outfit.id}`, method, body, b.cookie, 404);
  }
  assert.deepEqual((await request('/outfits', 'GET', undefined, b.cookie)).body, []);
  assert.deepEqual((await request('/clothing-items', 'GET', undefined, b.cookie)).body, []);
  await request(`/clothing-items/${garments[0]}`, 'PATCH', {userId: b.body.id}, a.cookie, 400);
  const customA = (await request('/categories', 'POST', {name: 'Mi categoría', type: 'ACCESSORY'}, a.cookie, 201)).body;
  const customB = (await request('/categories', 'POST', {name: 'Mi categoría', type: 'ACCESSORY'}, b.cookie, 201)).body;
  assert.notEqual(customA.id, customB.id);
  await request('/categories', 'POST', {name: 'mi categoría', type: 'ACCESSORY'}, a.cookie, 409);
  await request(`/categories/${customA.id}`, 'DELETE', undefined, a.cookie, 204);

  const emailLogin = await request('/auth/login', 'POST', {identifier: aData.email.toUpperCase(), password});
  assert.equal(emailLogin.body.id, a.body.id);
  await request('/auth/login', 'POST', {identifier: aData.email, password: 'wrong'}, '', 401);
  await request('/auth/login', 'POST', {identifier: 'unknown_user', password: 'wrong'}, '', 401);
  await request('/auth/logout', 'POST', {}, emailLogin.cookie, 204);
  await request('/auth/me', 'GET', undefined, emailLogin.cookie, 401);
  const usernameLogin = await request('/auth/login', 'POST', {identifier: aData.username.toUpperCase(), password});
  assert.equal(usernameLogin.body.id, a.body.id);
  assert.equal((await request('/outfits', 'GET', undefined, usernameLogin.cookie)).body[0].id, outfit.id);
  const switched = await request('/auth/login', 'POST', {identifier: bData.username, password}, usernameLogin.cookie);
  assert.equal(switched.body.id, b.body.id);
  await request('/auth/me', 'GET', undefined, usernameLogin.cookie, 401);
  assert.deepEqual((await request('/outfits', 'GET', undefined, switched.cookie)).body, []);
  await prisma.session.updateMany({where: {userId: b.body.id}, data: {expiresAt: new Date(0)}});
  await request('/auth/me', 'GET', undefined, switched.cookie, 401);
  await request('/auth/me', 'PATCH', {firstName: 'Anonymous'}, '', 401);
  await request(`/auth/me/availability?field=username&value=${aData.username}`, 'GET', undefined, '', 401);
  assert.equal((await request(`/auth/me/availability?field=username&value=${aData.username.toUpperCase()}`, 'GET', undefined, a.cookie)).body.available, true);
  assert.equal((await request(`/auth/me/availability?field=email&value=${encodeURIComponent(aData.email)}`, 'GET', undefined, a.cookie)).body.available, true);
  assert.equal((await request(`/auth/me/availability?field=username&value=${bData.username}`, 'GET', undefined, a.cookie)).body.available, false);
  assert.equal((await request(`/auth/me/availability?field=email&value=${encodeURIComponent(bData.email)}`, 'GET', undefined, a.cookie)).body.available, false);
  await request('/auth/me', 'PATCH', {email: aData.email, username: aData.username}, a.cookie);
  const emailConflict = await request('/auth/me', 'PATCH', {firstName: 'Must not persist', email: bData.email}, a.cookie, 409);
  assert.equal(emailConflict.body.field, 'email');
  const usernameConflict = await request('/auth/me', 'PATCH', {username: bData.username}, a.cookie, 409);
  assert.equal(usernameConflict.body.field, 'username');
  assert.equal((await request('/auth/me', 'GET', undefined, a.cookie)).body.firstName, aData.firstName);
  await request('/auth/me', 'PATCH', {userId: b.body.id, firstName: 'Intrusion'}, a.cookie, 400);
  await request('/auth/me', 'PATCH', {password: 'not allowed here'}, a.cookie, 400);
  await request('/auth/me', 'PATCH', {}, a.cookie, 400);
  await request('/auth/me', 'PATCH', {birthday: '2999-01-01'}, a.cookie, 400);
  await request('/auth/me', 'PATCH', {phone: 'invalid'}, a.cookie, 400);
  await request('/auth/me', 'PATCH', {avatarUrl: 'data:image/svg+xml;base64,PHN2Zz4='}, a.cookie, 400);
  const updatedIdentity = account('updated');
  const avatarUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN3sAAAAASUVORK5CYII=';
  const updatedProfile = (await request('/auth/me', 'PATCH', {
    email: updatedIdentity.email.toUpperCase(), username: updatedIdentity.username.toUpperCase(),
    firstName: '  Perfil actualizado  ', lastName: 'Prueba', birthday: '2000-02-29', phone: '+52 5587654321', avatarUrl,
  }, a.cookie)).body;
  assert.equal(updatedProfile.id, a.body.id);
  assert.equal(updatedProfile.firstName, 'Perfil actualizado');
  assert.equal(updatedProfile.lastName, 'Prueba');
  assert.equal(updatedProfile.email, updatedIdentity.email);
  assert.equal(updatedProfile.username, updatedIdentity.username);
  assert.equal(updatedProfile.phone, '+52 5587654321');
  assert.equal(updatedProfile.birthday.slice(0, 10), '2000-02-29');
  assert.equal(updatedProfile.avatarUrl, avatarUrl);
  assert.equal(updatedProfile.passwordHash, undefined);
  assert.deepEqual((await request('/auth/me', 'GET', undefined, a.cookie)).body, updatedProfile);
  assert.equal((await request('/outfits', 'GET', undefined, a.cookie)).body[0].id, outfit.id);
  assert.equal((await request('/clothing-items', 'GET', undefined, a.cookie)).body.length, 3);
  await request('/auth/login', 'POST', {identifier: aData.email, password}, '', 401);
  const newEmailLogin = await request('/auth/login', 'POST', {identifier: updatedIdentity.email, password});
  assert.equal(newEmailLogin.body.id, a.body.id);
  const newUsernameLogin = await request('/auth/login', 'POST', {identifier: updatedIdentity.username, password});
  assert.equal(newUsernameLogin.body.id, a.body.id);
  assert.equal((await prisma.user.findUniqueOrThrow({where: {id: b.body.id}})).email, bData.email);
  const clearedProfile = (await request('/auth/me', 'PATCH', {lastName: '', avatarUrl: null}, a.cookie)).body;
  assert.equal(clearedProfile.lastName, null); assert.equal(clearedProfile.avatarUrl, null);
  assert.equal(clearedProfile.phone, updatedProfile.phone);
  assert.equal((await request(`/auth/availability?field=email&value=${encodeURIComponent(aData.email)}`)).body.available, true);
  const nextPassword = 'Drixer updated verification passphrase 2026!';
  const passwordInput = {currentPassword: password, newPassword: nextPassword, confirmPassword: nextPassword};
  await request('/auth/me/password', 'POST', passwordInput, '', 401);
  const wrongCurrent = await request('/auth/me/password', 'POST', {...passwordInput, currentPassword: 'wrong current password'}, a.cookie, 400);
  assert.equal(wrongCurrent.body.field, 'currentPassword');
  await request('/auth/me', 'GET', undefined, a.cookie);
  await request('/auth/me/password', 'POST', {...passwordInput, newPassword: 'short', confirmPassword: 'short'}, a.cookie, 400);
  await request('/auth/me/password', 'POST', {...passwordInput, confirmPassword: 'a different confirmation'}, a.cookie, 400);
  await request('/auth/me/password', 'POST', {currentPassword: password, newPassword: password, confirmPassword: password}, a.cookie, 400);
  await request('/auth/me/password', 'POST', {...passwordInput, userId: b.body.id}, a.cookie, 400);
  const bobSession = await request('/auth/login', 'POST', {identifier: bData.username, password});
  const changedPassword = await request('/auth/me/password', 'POST', passwordInput, a.cookie, 204);
  assert.ok(changedPassword.cookie && changedPassword.cookie !== a.cookie);
  assert.match(changedPassword.headers.get('set-cookie')!, /HttpOnly/i);
  assert.equal(changedPassword.body, null);
  await request('/auth/me', 'GET', undefined, a.cookie, 401);
  await request('/auth/me', 'GET', undefined, newEmailLogin.cookie, 401);
  await request('/auth/me', 'GET', undefined, newUsernameLogin.cookie, 401);
  assert.equal((await request('/auth/me', 'GET', undefined, changedPassword.cookie)).body.id, a.body.id);
  assert.equal((await request('/auth/me', 'GET', undefined, bobSession.cookie)).body.id, b.body.id);
  assert.equal((await request('/outfits', 'GET', undefined, changedPassword.cookie)).body[0].id, outfit.id);
  await request('/auth/login', 'POST', {identifier: updatedIdentity.username, password}, '', 401);
  const newCredentialLogin = await request('/auth/login', 'POST', {identifier: updatedIdentity.username, password: nextPassword});
  assert.equal(newCredentialLogin.body.id, a.body.id);
  console.log(`OK: ${checks} authentication and account-isolation API checks.`);
  if (process.argv.includes('--preview')) {
    console.log(`BROWSER_USERNAME=${updatedIdentity.username}`);
    console.log(`BROWSER_OTHER_USERNAME=${bData.username}`);
    console.log(`BROWSER_OTHER_EMAIL=${bData.email}`);
    console.log('BROWSER_PASSWORD=use the nextPassword constant from this verification script');
    console.log('Browser test account ready; send Enter to remove only these temporary accounts.');
    process.stdin.resume(); await new Promise<void>(resolve => process.stdin.once('data', () => resolve())); process.stdin.pause();
  }
} finally {
  try {
  const users = await prisma.user.findMany({where: {username: {startsWith: tag + '_'}}, select: {id: true}});
  const ids = users.map(user => user.id);
  await prisma.$transaction(async tx => {
    await tx.outfit.deleteMany({where: {userId: {in: ids}}});
    await tx.clothingItem.deleteMany({where: {userId: {in: ids}}});
    await tx.category.deleteMany({where: {userId: {in: ids}}});
    await tx.user.deleteMany({where: {id: {in: ids}}});
  });
  console.log('OK: temporary accounts and their records removed; existing unassigned records preserved.');
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await prisma.$disconnect();
  }
}
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
