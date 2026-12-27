// node --experimental-strip-types scripts/test-cart-gallery.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { listingPhotos, movePhoto, resolvePhotos } from '../src/utils/listingPhotos.ts';

const cover = 'https://example.org/front.jpg';
const back = 'https://example.org/back.jpg';
const local = { uri: 'file:///detail.jpg', mime: 'image/jpeg' };

test('Galería: normaliza fotos guardadas, elige portada y conserva el orden sin volver a subir', async () => {
  const existing = listingPhotos(cover, [cover, back, back, '']);
  const moved = movePhoto(existing, 1, 0);
  assert.equal(existing[0].uri, cover);
  assert.deepEqual(await resolvePhotos(moved, assert.fail), { cover_image_url: back, gallery_images: [cover] });
  assert.deepEqual(await resolvePhotos(moved.slice(1), assert.fail), { cover_image_url: cover, gallery_images: [] });
});

test('Galería: admite ocho fotos, rechaza cero y nueve y no entrega una galería parcial', async () => {
  const eight = Array.from({ length: 8 }, (_, i) => ({ ...local, uri: 'file:///' + i }));
  const result = await resolvePhotos(eight, async uri => uri.replace('file:///', 'https://example.org/'));
  assert.equal(result.gallery_images.length, 7);
  assert.equal(result.gallery_images[6], 'https://example.org/7');
  await assert.rejects(resolvePhotos([], assert.fail), /8/);
  await assert.rejects(resolvePhotos([...eight, local], assert.fail), /8/);
  let attempts = 0;
  await assert.rejects(resolvePhotos(eight, async () => {
    if (++attempts === 2) throw new Error('offline');
    return cover;
  }), /offline/);
  assert.equal(attempts, 2);
});

// Cargamos el servicio real aislando las fronteras externas. Nunca se envían datos ni pagos.
const mocks = {
  './supabase': 'export const supabase = globalThis.qa.db, SUPABASE_URL = "";',
  './chargeService': 'export const chargeWithKushki = () => { throw Error("No cobrar"); };',
  './availabilityService': `
    export const getUnavailableDates = async () => globalThis.qa.blocked;
    export const getPackageUnavailableDates = async () => globalThis.qa.blocked;
    export const fetchAvailableUnitsCount = async () => globalThis.qa.stock;
  `,
  '@/utils/calendar': 'export const todayKey = () => "2030-10-01";',
  '@/utils/errors': 'export const serviceError = () => Error("Error");',
};
const qa = globalThis.qa = { blocked: [], stock: 3, writes: [], matches: {}, stale: false, db: {
  auth: { getUser: async () => ({ data: { user: { id: 'rider' } } }) },
  from(table) {
    assert.equal(table, 'cart_items');
    return {
      update(patch) { qa.writes.push(patch); return this; },
      eq(key, value) { qa.matches[key] = value; return this; },
      select() { return this; },
      maybeSingle: async () => ({ data: qa.stale ? null : { id: 'line' }, error: null }),
    };
  },
} };
const hooks = registerHooks({ resolve(name, ctx, next) {
  if (Object.hasOwn(mocks, name)) return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(mocks[name]) };
  return next(name, ctx);
} });
const { editCartItem } = await import('../src/services/cartService.ts');
const { saveContactPhone } = await import('../src/services/profileService.ts');
hooks.deregister();
const row = { id: 'line', item_type: 'listing', listing_id: 'speaker', start_date: '2030-11-01', end_date: '2030-11-02', quantity: 1 };

test('Carrito: bloqueos intermedios, stock, fechas pasadas y cantidades no válidas no generan escrituras', async () => {
  qa.blocked = ['2030-11-03'];
  assert.ok((await editCartItem(row, '2030-11-02', '2030-11-04', 2)).error);
  qa.blocked = [];
  for (const n of [0, -1, 1.5, 4]) assert.ok((await editCartItem(row, '2030-11-01', '2030-11-01', n)).error);
  assert.ok((await editCartItem(row, '2030-09-01', '2030-09-01', 1)).error);
  assert.ok((await editCartItem({ ...row, item_type: 'package', package_id: 'kit' }, '2030-11-01', '2030-11-01', 2)).error);
  assert.equal(qa.writes.length, 0);
});

test('Carrito: guarda solo cantidad y fechas propias, detecta ediciones concurrentes', async () => {
  assert.deepEqual(await editCartItem(row, '2030-12-01', '2030-12-01', 3), {});
  assert.deepEqual(qa.writes[0], { start_date: '2030-12-01', end_date: '2030-12-01', quantity: 3 });
  assert.deepEqual(qa.matches, { id: 'line', client_id: 'rider', start_date: row.start_date, end_date: row.end_date, quantity: 1 });
  qa.stale = true;
  assert.ok((await editCartItem(row, '2030-12-01', '2030-12-01', 1)).error);
});

test('Contacto: rechaza otra cuenta, no sobrescribe el resto del perfil y avisa si el número está ocupado', async () => {
  assert.ok(await saveContactPhone('other', '0991234567'));
  const writes = [];
  qa.db.from = table => {
    assert.equal(table, 'profiles');
    return {
      update(value) { writes.push(value); return this; },
      eq(key, value) { assert.equal(key, 'id'); assert.equal(value, 'rider'); return this; },
      select() { return this; },
      single: async () => writes.length === 1 ? { data: { id: 'rider' } } : { error: { code: '23505' } },
    };
  };
  assert.equal(await saveContactPhone('rider', '0991234567'), null);
  assert.deepEqual(writes, [{ phone: '0991234567' }]);
  assert.match(await saveContactPhone('rider', '0991234567'), /ya está registrado/);
});
