/** Filtros que Explorar, Home y Crear ruta le mandan a GET /bodegas. Los precios van en pesos. */
export type FiltrosBodegas = {
  zona?: string | null;
  busqueda?: string;
  precioMin?: number;
  precioMax?: number;
  recomendada?: boolean;
};

// Deja sólo los filtros con valor, ya convertidos a lo que espera la API.
function parametros(filtros: FiltrosBodegas) {
  const params = new URLSearchParams();
  if (filtros.zona) params.set('zona', filtros.zona);
  if (filtros.busqueda?.trim()) params.set('busqueda', filtros.busqueda.trim());
  // La API compara en centavos, igual que la base.
  if (filtros.precioMin !== undefined) params.set('precioMin', String(filtros.precioMin * 100));
  if (filtros.precioMax !== undefined) params.set('precioMax', String(filtros.precioMax * 100));
  if (filtros.recomendada !== undefined) params.set('recomendada', String(filtros.recomendada));
  return params;
}

/** Identifica la combinación de filtros. Si cambia, la lista vuelve a la página 1. */
export function claveFiltros(filtros: FiltrosBodegas) {
  return parametros(filtros).toString();
}

/** URL de una página a partir de la clave de filtros (la base filtra antes de paginar). */
export function urlPagina(clave: string, pagina: number, limite: number) {
  return `/bodegas?pagina=${pagina}&limite=${limite}${clave ? `&${clave}` : ''}`;
}

export function consultaBodegas(filtros: FiltrosBodegas, pagina: number, limite: number) {
  return urlPagina(claveFiltros(filtros), pagina, limite);
}

export function hayMasPaginas(cargadas: number, total: number) {
  return cargadas < total;
}
