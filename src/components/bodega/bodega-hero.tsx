import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Photo } from '@/components/ui/photo';
import { Colors, Spacing } from '@/constants/theme';
import type { Bodega } from '@/data/bodegas';

type BodegaHeroProps = {
  bodega: Bodega;
  favorita: boolean;
  favoritaDeshabilitada: boolean;
  onBack: () => void;
  onToggleFavorita: () => void;
};

/** Portada del detalle: foto, botones de volver y favorito, nombre y ubicación. */
export function BodegaHero({ bodega, favorita, favoritaDeshabilitada, onBack, onToggleFavorita }: BodegaHeroProps) {
  const insets = useSafeAreaInsets();
  const accionFavorita = favorita ? 'Quitar de favoritos' : 'Agregar a favoritos';

  return (
    // Botones arriba y nombre abajo van en el flujo: un nombre largo agranda el hero
    // en lugar de meterse detrás de los botones.
    <View style={[styles.container, { paddingTop: insets.top + Spacing.sm }]}>
      {bodega.imagen ? (
        <Photo source={bodega.imagen} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fallback]} />
      )}
      <View style={styles.overlay} />

      <View style={styles.actions}>
        <IconButton icon="back" variant="overlay" accessibilityLabel="Volver" onPress={onBack} />
        <IconButton
          icon={favorita ? 'heartFill' : 'heart'}
          variant="overlay"
          color={favorita ? 'terracota' : 'textOnPrimary'}
          accessibilityLabel={favoritaDeshabilitada ? 'Estado de favorito no disponible' : accionFavorita}
          disabled={favoritaDeshabilitada}
          onPress={onToggleFavorita}
        />
      </View>

      <View style={styles.content}>
        <AppText variant="display" color="textOnPrimary">
          {bodega.nombre}
        </AppText>
        <View style={styles.location}>
          <Icon name="pin" size={12} color="textOnPrimary" />
          <AppText variant="caption" color="textOnPrimary" style={styles.locationText}>
            {bodega.localidad}, {bodega.zona}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 300,
    justifyContent: 'space-between',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  fallback: {
    backgroundColor: Colors.wineDark,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(50, 30, 32, 0.3)',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  content: {
    gap: Spacing.xs,
  },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  locationText: {
    flexShrink: 1,
  },
});
