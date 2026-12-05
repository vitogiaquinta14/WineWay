import { createContext, use, useCallback, type ReactNode } from 'react';
import { api } from '@/services/api';
import { useRecurso } from './use-recurso';
type Filtros = {
  zonas: string[];
  tiposBodega: string[];
  caracteristicas: string[];
  tiposVino: string[];
  perfilesVino: string[];
  cepas: { id: string; nombre: string }[];
  tiposExperiencia: { id: string; nombre: string; gastronomia: boolean }[];
};
// El contexto guarda sólo las opciones de los filtros (zonas, cepas…), que son pocas.
// Las bodegas NO se guardan acá: cada pantalla las pide paginadas y filtradas a la API
// con useBodegasPaginadas.
type Catalogo = {
  zonas: string[];
  filtros: Filtros | null;
  cargando: boolean;
  error: string | null;
  recargar: () => Promise<void>;
};
const Contexto = createContext<Catalogo | null>(null);
export function CatalogoProvider({ children }: { children: ReactNode }) {
  const cargar = useCallback(() => api<Filtros>('/catalogo/filtros'), []);
  const { datos: filtros, error, cargando, recargar } = useRecurso<Filtros | null>(cargar, null);
  return (
    <Contexto value={{ filtros, zonas: filtros?.zonas ?? [], cargando, error, recargar }}>
      {children}
    </Contexto>
  );
}
export function useCatalogo() {
  const valor = use(Contexto);
  if (!valor) throw new Error('Falta CatalogoProvider');
  return valor;
}
