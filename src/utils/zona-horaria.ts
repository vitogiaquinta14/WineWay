/** Zona horaria de las bodegas: todos los horarios del catálogo y de las rutas son hora de Mendoza. */
export const ZONA_HORARIA = 'America/Argentina/Mendoza';

/** Fecha (YYYY-MM-DD) y minutos del día que marca el reloj de la zona en ese instante. */
function relojLocal(instante: Date, zona: string) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instante);
  const v = (tipo: string) => Number(partes.find((p) => p.type === tipo)!.value);
  return Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'));
}

/**
 * Instante UTC en que el reloj de la zona marca `fecha` a los `minutos` del día.
 * El desfase sale de la base de zonas horarias (Intl), no de un "-03:00" fijo.
 */
export function instanteLocal(fecha: string, minutos = 0, zona = ZONA_HORARIA): Date {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const relojComoUtc = Date.UTC(anio, mes - 1, dia, 0, minutos);
  const desfase = (instante: number) => relojLocal(new Date(instante), zona) - instante;
  const aproximado = relojComoUtc - desfase(relojComoUtc);
  // Segunda pasada: si la zona cambia de desfase ese día (horario de verano), usa el del instante real.
  return new Date(relojComoUtc - desfase(aproximado));
}
