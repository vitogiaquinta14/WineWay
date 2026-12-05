export class ErrorAPI extends Error {
  constructor(
    public status: number,
    public codigo: string,
    mensaje: string,
    public campos: Record<string, string> = {},
  ) {
    super(mensaje);
  }
}
type Opciones = { method?: string; body?: unknown; sinSesion?: boolean };
const TIMEOUT_MS = 10_000;
export function crearCliente(config: {
  baseUrl: string;
  getToken: () => string | null;
  fetcher?: typeof fetch;
  onUnauthorized?: () => void;
  /** Milisegundos máximos de espera por respuesta antes de abortar la solicitud. */
  timeoutMs?: number;
}) {
  return async function solicitar<T = unknown>(ruta: string, opciones: Opciones = {}): Promise<T> {
    if (!config.baseUrl)
      throw new Error('Configurá EXPO_PUBLIC_API_URL con la dirección del backend.');
    const token = opciones.sinSesion ? null : config.getToken();
    //- : Response: indica a TypeScript que guardará una respuesta HTTP de fetch
    let respuesta: Response;
    // AbortController permite cancelar el fetch: si el servidor no contesta a tiempo,
    // el temporizador llama a abort() y fetch se rechaza en vez de quedar colgado.
    const control = new AbortController();
    const temporizador = setTimeout(() => control.abort(), config.timeoutMs ?? TIMEOUT_MS);
    try {
      respuesta = await (config.fetcher ?? fetch)(`${config.baseUrl.replace(/\/$/, '')}${ruta}`, {
        method: opciones.method ?? 'GET',
        headers: {
          Accept: 'application/json',
          //si hay un body, se agrega la cabecera Content-Type para indicar que el cuerpo es JSON. Si no hay body, no se agrega nada.
          ...(opciones.body === undefined ? {} : { 'Content-Type': 'application/json' }),
          //si hay un token, se agrega a la cabecera Authorization para que el backend pueda verificar la sesión del usuario. Si no hay token, no se agrega nada.
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: opciones.body === undefined ? undefined : JSON.stringify(opciones.body),
        signal: control.signal,
      });
    } catch {
      throw new Error(
        control.signal.aborted
          ? 'El servidor tardó demasiado en responder. Probá de nuevo en un momento.'
          : 'No se pudo conectar con WineWay. Revisá la conexión y la dirección del servidor.',
      );
    } finally {
      clearTimeout(temporizador);
    }
    if (respuesta.status === 204) return undefined as T;
    // Se lee el cuerpo como texto y se intenta convertir a JSON: si el servidor (o un proxy
    // delante) devuelve HTML o texto plano, respuesta.json() explotaría con un SyntaxError
    // incomprensible para la persona usuaria.
    const texto = await respuesta.text();
    let datos;
    try {
      datos = texto ? JSON.parse(texto) : undefined;
    } catch {
      throw new ErrorAPI(
        respuesta.status,
        'RESPUESTA_INVALIDA',
        respuesta.ok
          ? 'El servidor respondió en un formato inesperado.'
          : `El servidor respondió con un error (${respuesta.status}).`,
      );
    }
    if (!respuesta.ok) {
      if (respuesta.status === 401 && !opciones.sinSesion) config.onUnauthorized?.();
      throw new ErrorAPI(
        respuesta.status,
        datos?.error?.codigo ?? 'ERROR_HTTP',
        datos?.error?.mensaje ?? 'No se pudo completar la operación.',
        datos?.error?.campos ?? {},
      );
    }
    return datos as T;
  };
}
