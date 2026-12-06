import { useEffect, useEffectEvent } from 'react';
import { avisarError } from '@/utils/avisar-error';

/**
 * Para los errores de carga que quedan guardados en un estado (useRecurso, listas paginadas):
 * cuando aparece un error nuevo, lo muestra con avisarError.
 */
export function useAvisarError(error: string | null, titulo: string, reintentar?: () => void) {
  // useEffectEvent lee siempre el último reintentar sin que el efecto se repita en cada render.
  const avisar = useEffectEvent((mensaje: string) => avisarError(titulo, mensaje, reintentar));
  useEffect(() => {
    if (error) avisar(error);
  }, [error]);
}
