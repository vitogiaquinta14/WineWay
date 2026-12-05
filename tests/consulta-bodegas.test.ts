import assert from 'node:assert/strict';
import { test } from 'node:test';

const modulo = () => import(new URL('../src/utils/consulta-bodegas.ts', import.meta.url).href);

test('la consulta lleva página y límite, y omite los filtros vacíos', async () => {
  const { consultaBodegas } = await modulo();
  assert.equal(consultaBodegas({}, 1, 10), '/bodegas?pagina=1&limite=10');
  assert.equal(
    consultaBodegas({ zona: null, busqueda: '   ', recomendada: undefined }, 2, 10),
    '/bodegas?pagina=2&limite=10',
  );
});
test('los filtros viajan como query params y el precio en pesos pasa a centavos', async () => {
  const { consultaBodegas } = await modulo();
  const url = consultaBodegas(
    { zona: 'Valle de Uco', busqueda: ' Zuccardi ', precioMin: 1000, precioMax: 30000, recomendada: true },
    3,
    10,
  );
  const params = new URL(url, 'http://x').searchParams;
  assert.equal(params.get('zona'), 'Valle de Uco');
  assert.equal(params.get('busqueda'), 'Zuccardi');
  assert.equal(params.get('precioMin'), '100000');
  assert.equal(params.get('precioMax'), '3000000');
  assert.equal(params.get('recomendada'), 'true');
  assert.equal(params.get('pagina'), '3');
});
test('la clave de los filtros no depende de la página: cambia sólo si cambia un filtro', async () => {
  const { claveFiltros } = await modulo();
  assert.equal(claveFiltros({ zona: 'Luján' }), claveFiltros({ zona: 'Luján', busqueda: '' }));
  assert.notEqual(claveFiltros({ zona: 'Luján' }), claveFiltros({ zona: 'Maipú' }));
});
test('hay más páginas mientras lo cargado no llegue al total', async () => {
  const { hayMasPaginas } = await modulo();
  assert.equal(hayMasPaginas(10, 29), true);
  assert.equal(hayMasPaginas(29, 29), false);
  assert.equal(hayMasPaginas(0, 0), false);
});
