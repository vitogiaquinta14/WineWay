import { useCallback, useEffect, useRef, useState } from 'react';
import type { Bodega } from '@/data/bodegas';
import { api } from '@/services/api';
import {
  claveFiltros,
  hayMasPaginas,
  urlPagina,
  type FiltrosBodegas,
} from '@/utils/consulta-bodegas';

type Opciones = {
  /** Bodegas por página. */
  limite?: number;
  /** En false no consulta (por ejemplo, el buscador vacío). */
  activo?: boolean;
  /** Espera a que el filtro deje de cambiar antes de consultar (debounce). */
  esperaMs?: number;
};
type Estado = {
  bodegas: Bodega[];
  total: number;
  pagina: number;
  cargando: boolean;
  cargandoMas: boolean;
  error: string | null;
  errorMas: string | null;
};
const inicial = (cargando: boolean): Estado => ({
  bodegas: [],
  total: 0,
  pagina: 0,
  cargando,
  cargandoMas: false,
  error: null,
  errorMas: null,
});

/**
 * Lista de bodegas paginada en la API, para scroll infinito.
 * - Cuando cambian los filtros, descarta lo cargado y pide la página 1.
 * - cargarMas() pide la página siguiente y la agrega abajo de las que ya están.
 * Los filtros los aplica la base: acá nunca se filtra la lista.
 */
export function useBodegasPaginadas(
  filtros: FiltrosBodegas,
  { limite = 10, activo = true, esperaMs = 0 }: Opciones = {},
) {
  // La clave es un string: el efecto se vuelve a ejecutar sólo si cambia un filtro de verdad.
  const clave = claveFiltros(filtros);
  const [estado, setEstado] = useState<Estado>(() => inicial(activo));
  const [intento, setIntento] = useState(0);
  // Número de la consulta vigente. Si llega la respuesta de una consulta vieja (el filtro
  // cambió mientras viajaba), se ignora para no mezclar bodegas de dos filtros distintos.
  const consulta = useRef(0);
  // onEndReached puede dispararse varias veces seguidas: evita pedir la misma página dos veces.
  const pidiendo = useRef(false);
  // Si cambió algún filtro, se vacía la lista en este mismo render (patrón recomendado por
  // React en lugar de un setState dentro del efecto); el efecto de abajo pide la página 1.
  const firma = `${clave}|${limite}|${activo}|${intento}`;
  const [firmaActual, setFirmaActual] = useState(firma);
  if (firma !== firmaActual) {
    setFirmaActual(firma);
    setEstado(inicial(activo));
  }

  useEffect(() => {
    const id = ++consulta.current;
    pidiendo.current = false;
    if (!activo) return;
    const espera = setTimeout(() => {
      api<{ items: Bodega[]; total: number }>(urlPagina(clave, 1, limite))
        .then((r) => {
          if (id === consulta.current)
            setEstado({ ...inicial(false), bodegas: r.items, total: r.total, pagina: 1 });
        })
        .catch((e: Error) => {
          if (id === consulta.current) setEstado({ ...inicial(false), error: e.message });
        });
    }, esperaMs);
    return () => clearTimeout(espera);
  }, [clave, limite, activo, esperaMs, intento]);

  const pedirSiguiente = useCallback(
    (reintento: boolean) => {
      const { cargando, error, errorMas, bodegas, total, pagina } = estado;
      if (pidiendo.current || cargando || error || (errorMas && !reintento)) return;
      if (!hayMasPaginas(bodegas.length, total)) return;
      pidiendo.current = true;
      const id = consulta.current;
      const siguiente = pagina + 1;
      setEstado((s) => ({ ...s, cargandoMas: true, errorMas: null }));
      api<{ items: Bodega[]; total: number }>(urlPagina(clave, siguiente, limite))
        .then((r) => {
          if (id !== consulta.current) return;
          setEstado((s) => ({
            ...s,
            // Por si se agregó una bodega entre página y página y el corrimiento repite una.
            bodegas: [...s.bodegas, ...r.items.filter((b) => !s.bodegas.some((x) => x.id === b.id))],
            total: r.total,
            pagina: siguiente,
            cargandoMas: false,
          }));
        })
        .catch((e: Error) => {
          if (id === consulta.current)
            setEstado((s) => ({ ...s, cargandoMas: false, errorMas: e.message }));
        })
        .finally(() => {
          if (id === consulta.current) pidiendo.current = false;
        });
    },
    [estado, clave, limite],
  );

  return {
    bodegas: estado.bodegas,
    total: estado.total,
    cargando: estado.cargando,
    cargandoMas: estado.cargandoMas,
    error: estado.error,
    errorMas: estado.errorMas,
    hayMas: hayMasPaginas(estado.bodegas.length, estado.total),
    /** Para onEndReached: pide la página siguiente si hay. */
    cargarMas: () => pedirSiguiente(false),
    /** Para el botón Reintentar del pie, cuando falló una página siguiente. */
    reintentarMas: () => pedirSiguiente(true),
    /** Vuelve a la página 1 con los mismos filtros. */
    recargar: () => setIntento((n) => n + 1),
  };
}
