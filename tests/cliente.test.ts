import assert from 'node:assert/strict';
import { test } from 'node:test';
test('cliente HTTP agrega sesión y JSON, devuelve datos reales y respeta 204', async () => {
  const { crearCliente } = await import(
    new URL('../src/services/api-core.ts', import.meta.url).href
  );
  const llamadas: { url: string; options: RequestInit }[] = [];
  const cliente = crearCliente({
    baseUrl: 'http://api.test/api',
    getToken: () => 'sesion',
    fetcher: async (url: string, options: RequestInit) => {
      llamadas.push({ url, options });
      return new Response(JSON.stringify({ nombre: 'Desde BD' }), { status: 200 });
    },
  });
  assert.deepEqual(await cliente('/bodegas'), { nombre: 'Desde BD' });
  assert.equal(
    llamadas[0].options.headers && new Headers(llamadas[0].options.headers).get('Authorization'),
    'Bearer sesion',
  );
  await cliente('/cava', { method: 'POST', body: { vinoId: 'vino' } });
  assert.equal(llamadas[1].options.body, JSON.stringify({ vinoId: 'vino' }));
  const vacio = crearCliente({
    baseUrl: 'http://api.test/api',
    getToken: () => null,
    fetcher: async () => new Response(null, { status: 204 }),
  });
  assert.equal(await vacio('/cava/id', { method: 'DELETE' }), undefined);
});
test('cliente propaga error e invalida sesión ante 401 protegido', async () => {
  const { crearCliente } = await import(
    new URL('../src/services/api-core.ts', import.meta.url).href
  );
  let invalidaciones = 0;
  const cliente = crearCliente({
    baseUrl: 'http://api.test/api',
    getToken: () => 'sesion',
    onUnauthorized: () => invalidaciones++,
    fetcher: async () =>
      new Response(
        JSON.stringify({ error: { codigo: 'SESION_INVALIDA', mensaje: 'Sesión vencida' } }),
        { status: 401 },
      ),
  });
  await assert.rejects(cliente('/cava'), { message: 'Sesión vencida', codigo: 'SESION_INVALIDA' });
  assert.equal(invalidaciones, 1);
  await assert.rejects(cliente('/auth/login', { sinSesion: true }), { message: 'Sesión vencida' });
  assert.equal(invalidaciones, 1);
});
test('cliente conserva errores de campo para mostrarlos en la entrada correspondiente', async () => {
  const { crearCliente } = await import(
    new URL('../src/services/api-core.ts', import.meta.url).href
  );
  const campos = { username: 'Este usuario ya existe.', email: 'Este email ya está registrado.' };
  const cliente = crearCliente({
    baseUrl: 'http://api.test/api',
    getToken: () => null,
    fetcher: async () =>
      new Response(
        JSON.stringify({ error: { codigo: 'DUPLICADO', mensaje: 'Revisá los campos.', campos } }),
        { status: 409 },
      ),
  });
  await assert.rejects(cliente('/auth/registro', { method: 'POST' }), {
    codigo: 'DUPLICADO',
    campos,
  });
});
test('cliente corta con timeout si el servidor no responde', async () => {
  const { crearCliente } = await import(
    new URL('../src/services/api-core.ts', import.meta.url).href
  );
  let senal: AbortSignal | undefined;
  const cliente = crearCliente({
    baseUrl: 'http://api.test/api',
    getToken: () => null,
    timeoutMs: 20,
    // Simula un servidor colgado: sólo termina cuando el cliente aborta la solicitud.
    fetcher: (_url: string, options: RequestInit) =>
      new Promise<Response>((_resolver, rechazar) => {
        senal = options.signal ?? undefined;
        senal?.addEventListener('abort', () => rechazar(new DOMException('Abortado', 'AbortError')));
      }),
  });
  await assert.rejects(cliente('/bodegas'), { message: /tardó demasiado/ });
  assert.equal(senal?.aborted, true);
});
test('cliente explica una desconexión durante la descarga de favoritos', async () => {
  const { crearCliente } = await import(
    new URL('../src/services/api-core.ts', import.meta.url).href
  );
  const cliente = crearCliente({
    baseUrl: 'http://api.test/api',
    getToken: () => 'sesion',
    fetcher: async () => new Response(new ReadableStream({
      start: (stream) => stream.error(new TypeError('terminated')),
    })),
  });
  await assert.rejects(cliente('/favoritos'), { message: /Revisá tu conexión a internet/ });
});
test('cliente aplica el límite de espera también al cuerpo de la respuesta', async () => {
  const { crearCliente } = await import(
    new URL('../src/services/api-core.ts', import.meta.url).href
  );
  const cliente = crearCliente({
    baseUrl: 'http://api.test/api',
    getToken: () => 'sesion',
    timeoutMs: 20,
    fetcher: async (_url: string, options: RequestInit) => new Response(new ReadableStream({
      start: (stream) => {
        options.signal?.addEventListener('abort', () => stream.error(options.signal?.reason));
        setTimeout(() => {
          if (!options.signal?.aborted) stream.close();
        }, 100);
      },
    })),
  });
  await assert.rejects(cliente('/favoritos'), { message: /tardó demasiado/ });
});
test('cliente explica el error cuando la respuesta no es JSON', async () => {
  const { crearCliente } = await import(
    new URL('../src/services/api-core.ts', import.meta.url).href
  );
  const html = (status: number) =>
    crearCliente({
      baseUrl: 'http://api.test/api',
      getToken: () => null,
      fetcher: async () =>
        new Response('<html>Bad Gateway</html>', { status, headers: { 'Content-Type': 'text/html' } }),
    });
  // Error HTTP con cuerpo HTML (por ejemplo, un proxy caído): conserva el status y da un mensaje claro.
  await assert.rejects(html(502)('/bodegas'), {
    status: 502,
    codigo: 'RESPUESTA_INVALIDA',
    message: /respondió con un error \(502\)/,
  });
  // 200 con algo que no es JSON: no es lo que la API promete devolver.
  await assert.rejects(html(200)('/bodegas'), { message: /formato inesperado/ });
});
