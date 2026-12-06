import { Alert, Platform } from 'react-native';

/**
 * Cartel emergente para avisar un error, igual en toda la app: qué no se pudo hacer (título)
 * y por qué (el mensaje que armó el cliente HTTP). Si la operación se puede repetir, el cartel
 * ofrece «Reintentar».
 */
export function avisarError(titulo: string, mensaje: string, reintentar?: () => void) {
  // En la versión web Alert no muestra nada: se usa el cuadro del navegador.
  if (Platform.OS === 'web') {
    if (!reintentar) window.alert(`${titulo}\n${mensaje}`);
    else if (window.confirm(`${titulo}\n${mensaje}\n\n¿Querés reintentar?`)) reintentar();
    return;
  }
  Alert.alert(
    titulo,
    mensaje,
    reintentar
      ? [
          { text: 'Cerrar', style: 'cancel' },
          { text: 'Reintentar', onPress: reintentar },
        ]
      : [{ text: 'Entendido' }],
  );
}
