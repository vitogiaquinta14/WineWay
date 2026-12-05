import type { ImageSource } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Photo } from '@/components/ui/photo';
import { Colors, Radius, Spacing } from '@/constants/theme';

type HomeHeroProps = {
  onCreateRoute: () => void;
  /** Botón de perfil arriba a la derecha (según la wiki, el Perfil se abre desde la Home). */
  onProfilePress: () => void;
  image?: ImageSource | number;
};

/** Portada de la Home: foto a sangre con título y CTA para crear una ruta. */
export function HomeHero({
  onCreateRoute,
  onProfilePress,
  image = require('../../../assets/images/mendoza.jpeg'),
}: HomeHeroProps) {
  const insets = useSafeAreaInsets();

  return (
    // Perfil arriba y textos abajo van en el flujo (sin posiciones absolutas): si la fuente
    // crece, el hero se agranda en lugar de encimar los elementos.
    <View style={[styles.container, { paddingTop: insets.top + Spacing.sm }]}>
      {image ? (
        <Photo source={image} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fallback]} />
      )}
      <View style={styles.overlay} />

      <View style={styles.profile}>
        <IconButton
          icon="profile"
          variant="overlay"
          accessibilityLabel="Perfil"
          onPress={onProfilePress}
        />
      </View>

      <View style={styles.content}>
        <AppText variant="label" color="terracota">
          Mendoza, Argentina
        </AppText>
        <AppText variant="display" color="terracotaSoft">
          Explorá la cuna del Malbec
        </AppText>
        <Pressable
          accessibilityRole="button"
          onPress={onCreateRoute}
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}>
          <AppText variant="bodyBold" color="textOnPrimary">
            Crear mi ruta de viaje
          </AppText>
          <Icon name="arrowRight" size={14} color="textOnPrimary" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 320,
    justifyContent: 'space-between',
    gap: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  fallback: {
    backgroundColor: Colors.wineDark,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(50, 30, 32, 0.55)',
  },
  profile: {
    alignSelf: 'flex-end',
  },
  content: {
    gap: Spacing.sm,
    maxWidth: 280,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: Colors.terracota,
  },
  ctaPressed: {
    opacity: 0.85,
  },
});
