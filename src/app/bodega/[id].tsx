import { useRecurso } from '@/state/use-recurso';
import { useAvisarError } from '@/state/use-avisar-error';
import { avisarError } from '@/utils/avisar-error';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BodegaHero } from '@/components/bodega/bodega-hero';
import { ExperienciaCard } from '@/components/bodega/experiencia-card';
import { VinoCard } from '@/components/bodega/vino-card';
import { AgregarARutaSheet } from '@/components/ruta/agregar-a-ruta-sheet';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { StarRating } from '@/components/ui/star-rating';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { Bodega } from '@/data/bodegas';
import { api } from '@/services/api';
import { useRuta } from '@/state/ruta-context';
import { useSesion } from '@/state/sesion-context';
import { confirmar } from '@/utils/confirmar';

function volver() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}

export default function BodegaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { usuario } = useSesion();
  return <DetalleBodega key={`${id}-${usuario?.id ?? 'visitante'}`} id={id} />;
}
function DetalleBodega({ id }: { id: string }) {
  const { sesionIniciada, usuario } = useSesion();
  const { rutas } = useRuta();
  const [agregando, setAgregando] = useState(false);
  const abrirAgregar = () => {
    if (!sesionIniciada) router.push('/login');
    else if (rutas.length === 0)
      router.push({ pathname: '/crear-ruta', params: { aviso: 'sin-rutas' } });
    else setAgregando(true);
  };
  type Resena = {
    id: string;
    valoracion: number;
    comentario: string | null;
    usuario: { username: string; apodo: string | null };
  };
  const leerDetalle = useCallback(async () => {
    const [detalle, resenas] = await Promise.all([
      api<Bodega>(`/bodegas/${id}`),
      api<Resena[]>(`/bodegas/${id}/resenas`),
    ]);
    return { detalle, resenas };
  }, [id]);
  const leerFavorita = useCallback(async () => {
    if (!sesionIniciada) return false;
    const favoritas = await api<Bodega[]>('/favoritos');
    return favoritas.some((bodega) => bodega.id === id);
  }, [id, sesionIniciada]);
  const {
    datos: favoritaRemota,
    error: errorFavorita,
    cargando: cargandoFavorita,
    recargar: recargarFavorita,
  } = useRecurso<boolean | null>(leerFavorita, null);
  const {
    datos,
    cargando,
    error: errorCarga,
    recargar: cargar,
  } = useRecurso<{ detalle: Bodega | null; resenas: Resena[] }>(leerDetalle, {
    detalle: null,
    resenas: [],
  });
  // Si tampoco cargó la ficha, alcanza con un cartel: el del favorito sale cuando la ficha ya está.
  useAvisarError(datos.detalle ? errorFavorita : null, 'No se pudo cargar el estado de favorito', () => void recargarFavorita());
  useAvisarError(errorCarga, 'No se pudo cargar la bodega', () => void cargar());
  const bodega = datos.detalle;
  const { resenas } = datos;
  // Actualización optimista: el corazón muestra lo que se tocó sin esperar a la API.
  // null = todavía no se tocó, se muestra lo que dijo el servidor.
  const [favoritaLocal, setFavoritaLocal] = useState<boolean | null>(null);
  const favorita = favoritaLocal ?? favoritaRemota;
  const propia = resenas.find((r) => r.usuario.username === usuario?.username);
  const [valoracionEditada, setValoracion] = useState<number | null>(null);
  const [comentarioEditado, setComentario] = useState<string | null>(null);
  const valoracion = valoracionEditada ?? propia?.valoracion ?? 0;
  const comentario = comentarioEditado ?? propia?.comentario ?? '';
  const [enviando, setEnviando] = useState(false);
  const mutar = async (titulo: string, path: string, method: string, body?: unknown) => {
    setEnviando(true);
    try {
      await api(path, { method, body });
      await cargar();
      setValoracion(null);
      setComentario(null);
    } catch (e) {
      avisarError(titulo, (e as Error).message);
    } finally {
      setEnviando(false);
    }
  };
  // Bloqueo contra el doble toque: mientras el PUT/DELETE está en curso, los demás toques se
  // ignoran. Es un ref y no un estado porque cambia en el acto; un estado recién se actualiza
  // en el próximo render, y dos toques rápidos llegan antes.
  const guardandoFavorita = useRef(false);
  const alternarFavorita = async () => {
    if (guardandoFavorita.current || favorita === null) return;
    guardandoFavorita.current = true;
    const nueva = !favorita;
    setFavoritaLocal(nueva); // optimista: el corazón cambia ya
    try {
      await api(`/favoritos/${id}`, { method: nueva ? 'PUT' : 'DELETE' });
    } catch (e) {
      setFavoritaLocal(favorita); // vuelve al último estado confirmado
      avisarError(
        nueva ? 'No se pudo agregar a favoritos' : 'No se pudo quitar de favoritos',
        (e as Error).message,
      );
    } finally {
      guardandoFavorita.current = false;
    }
  };

  if (!bodega) {
    return (
      <Screen>
        {/* En el flujo, de arriba hacia abajo y con separación: volver, el aviso y Reintentar. */}
        <View style={styles.sinFicha}>
          <IconButton icon="back" accessibilityLabel="Volver" onPress={volver} />
          <EmptyState
            icon="winery"
            title={cargando ? 'Cargando bodega…' : 'No se pudo cargar la ficha'}
          />
          {errorCarga && <Button title="Reintentar" variant="outline" disabled={cargando} onPress={() => void cargar()} />}
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll padded={false} edges={['bottom']}>
      <StatusBar style="light" />

      <BodegaHero
        bodega={bodega}
        favorita={favorita === true}
        favoritaDeshabilitada={sesionIniciada && favorita === null}
        onBack={volver}
        onToggleFavorita={() =>
          sesionIniciada ? void alternarFavorita() : router.push('/login')
        }
      />

      <View style={styles.sections}>
        {/* El error sale en el cartel. Si lo cerraste, el corazón queda deshabilitado hasta reintentar. */}
        {errorFavorita && (
          <Button title="Reintentar favorito" variant="outline" disabled={cargandoFavorita}
            onPress={() => void recargarFavorita()} />
        )}
        {!bodega.activa && <AppText color="malbec">Esta bodega está inactiva.</AppText>}
        <AppText variant="caption">
          Rating de demostración: {bodega.rating ?? 'sin datos'}. WineWay:{' '}
          {bodega.ratingWineWay?.toFixed(1) ?? 'sin reseñas'} ({bodega.cantidadResenas}).
        </AppText>
        <View style={styles.section}>
          <AppText variant="label">La bodega</AppText>
          <AppText variant="body" style={styles.description}>
            {bodega.descripcion}
          </AppText>
        </View>

        <View style={styles.section}>
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button
                title="Reservar"
                icon="external"
                variant="outline"
                onPress={() => WebBrowser.openBrowserAsync(bodega.sitioWeb)}
              />
            </View>
            {bodega.activa && (
              <View style={styles.action}>
                <Button title="Agregar a ruta" icon="plus" onPress={abrirAgregar} />
              </View>
            )}
          </View>
          <AppText variant="caption" align="center">
            La reserva se realiza en el sitio de la bodega.
          </AppText>
        </View>

        {bodega.experiencias.length > 0 && (
          <View style={styles.section}>
            <SectionHeader title="Experiencias disponibles" />
            {bodega.experiencias.map((experiencia) => (
              <ExperienciaCard key={experiencia.id} experiencia={experiencia} />
            ))}
          </View>
        )}

        <View style={styles.section}>
          <SectionHeader title="Reseñas WineWay" />
          {resenas.length === 0 && <AppText>Todavía no hay reseñas.</AppText>}
          {resenas.map((r) => (
            <View key={r.id} style={styles.resena}>
              <View style={styles.resenaTexto}>
                <AppText variant="bodyBold">
                  {r.usuario.apodo ?? r.usuario.username} · {r.valoracion}/5
                </AppText>
                {r.comentario ? <AppText>{r.comentario}</AppText> : null}
              </View>
              {r.id === propia?.id && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Borrar mi reseña"
                  hitSlop={8}
                  disabled={enviando}
                  onPress={() =>
                    void (async () => {
                      if (await confirmar('Borrar reseña', 'Tu reseña deja de verse en esta bodega.'))
                        await mutar('No se pudo borrar tu reseña', `/bodegas/${id}/mi-resena`, 'DELETE');
                    })()
                  }>
                  <Icon name="delete" size={18} color="malbec" />
                </Pressable>
              )}
            </View>
          ))}
          {sesionIniciada && !propia && (
            <>
              <AppText variant="heading">Tu reseña</AppText>
              <StarRating value={valoracion} onChange={setValoracion} />
              <TextField
                label="Comentario (opcional)"
                value={comentario}
                onChangeText={setComentario}
              />
              <Button
                title={enviando ? 'Publicando…' : 'Publicar reseña'}
                disabled={!valoracion || enviando}
                onPress={() =>
                  void mutar('No se pudo guardar tu reseña', `/bodegas/${id}/mi-resena`, 'PUT', {
                    valoracion,
                    comentario: comentario || null,
                  })
                }
              />
            </>
          )}
        </View>
        {bodega.vinos.length > 0 && (
          <View style={styles.section}>
            <SectionHeader title="Vinos destacados" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.carousel}
              contentContainerStyle={styles.carouselContent}
            >
              {bodega.vinos.map((vino) => (
                <VinoCard key={vino.id} vino={vino} />
              ))}
            </ScrollView>
          </View>
        )}
      </View>
      {agregando && <AgregarARutaSheet bodega={bodega} onClose={() => setAgregando(false)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sinFicha: {
    gap: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  sections: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  section: {
    gap: Spacing.md,
  },
  resena: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  resenaTexto: {
    flex: 1,
  },
  description: {
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  action: {
    flex: 1,
  },
  carousel: {
    marginHorizontal: -Spacing.lg,
  },
  carouselContent: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    gap: Spacing.md,
  },
});
