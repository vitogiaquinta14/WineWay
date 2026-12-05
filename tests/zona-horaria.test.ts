import assert from 'node:assert/strict';
import { test } from 'node:test';

const modulo = () => import(new URL('../src/utils/zona-horaria.ts', import.meta.url).href);

test('la zona horaria de la app es la de Mendoza', async () => {
  const { ZONA_HORARIA } = await modulo();
  assert.equal(ZONA_HORARIA, 'America/Argentina/Mendoza');
});

test('una hora local se convierte al instante UTC según la zona, no con un -03:00 fijo', async () => {
  const { instanteLocal } = await modulo();
  assert.equal(instanteLocal('2030-01-07', 600).toISOString(), '2030-01-07T13:00:00.000Z');
  // Madrid cambia de UTC+1 en invierno a UTC+2 en verano.
  assert.equal(instanteLocal('2030-01-07', 600, 'Europe/Madrid').toISOString(), '2030-01-07T09:00:00.000Z');
  assert.equal(instanteLocal('2030-07-01', 600, 'Europe/Madrid').toISOString(), '2030-07-01T08:00:00.000Z');
});
