/**
 * Envuelve una acción asíncrona para que no corra dos veces en paralelo: mientras la
 * primera está en curso, las demás llamadas se ignoran. Evita, por ejemplo, que un doble
 * toque en un botón mande dos solicitudes iguales a la API.
 * Se usa una variable común (no estado de React) porque el estado se actualiza recién en el
 * próximo render, y dos toques rápidos llegan antes de ese render.
 */
export function unaALaVez<A extends unknown[]>(accion: (...args: A) => Promise<void>) {
  let enCurso = false;
  return async (...args: A) => {
    if (enCurso) return;
    enCurso = true;
    try {
      await accion(...args);
    } finally {
      enCurso = false;
    }
  };
}
