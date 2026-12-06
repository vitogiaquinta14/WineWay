import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { BodegaCard } from '@/components/bodega/bodega-card';
import { BodegasMap } from '@/components/explorar/bodegas-map';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { SearchField } from '@/components/ui/search-field';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatPrecio, type Bodega, type Zona } from '@/data/bodegas';
import { useCatalogo } from '@/state/catalogo-context';
import { useBodegasPaginadas } from '@/state/use-bodegas-paginadas';
import { useAvisarError } from '@/state/use-avisar-error';
import { normalizar } from '@/utils/texto';

type Vista = 'lista' | 'mapa';
type Precio = number;

const PRECIO_MINIMO: Precio = 0;
const PRECIO_MAXIMO: Precio = 500000;

const vistas = [
  { value: 'lista', label: 'Lista' },
  { value: 'mapa', label: 'Mapa' },
] as const;

// Bodegas por página en la Lista. El Mapa necesita todos los pines del filtro en un solo
// pedido, así que usa el máximo que acepta la API.
const POR_PAGINA = 10;
const MAXIMO_MAPA = 100;
// Espera a que el filtro (o el texto) deje de cambiar antes de consultar a la API.
const ESPERA_MS = 300;

export default function ExplorarScreen() {
  const [busqueda, setBusqueda] = useState('');
  const [busquedaAplicada, setBusquedaAplicada] = useState('');//useState es un hook que permite agregar estado a un componente funcional. En este caso, se usa para almacenar el texto de búsqueda que el usuario ingresa y el texto de búsqueda que se aplica al filtrar las bodegas. La diferencia es que busqueda se actualiza cada vez que el usuario escribe, mientras que busquedaAplicada solo se actualiza cuando el usuario presiona buscar o selecciona una bodega. 
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);//muestra sugerencias al tipear busqueda
  const [vista, setVista] = useState<Vista>('lista');//esto define el estado de la vista actual, que puede ser 'lista' o 'mapa'. Se inicializa con 'lista'.
  const [zona, setZona] = useState<Zona | null>(null);//se usa para filtrar las bodegas por zona. Se inicializa con null ==> no hay filtro de zona aplicado.
  const [precioMinimo, setPrecioMinimo] = useState<Precio>(PRECIO_MINIMO);
  const [precioMaximo, setPrecioMaximo] = useState<Precio>(PRECIO_MAXIMO);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [bodegaSeleccionada, setBodegaSeleccionada] = useState<Bodega>();//se usa para almacenar la bodega que el usuario selecciona en la vista de mapa. Se inicializa con undefined ==> no hay bodega seleccionada.

  // Los filtros ya no se aplican acá: viajan a la API, que filtra y pagina en la base.
  // Cada vez que cambia uno, el hook descarta lo cargado y pide la página 1.
  const {
    bodegas: resultados,
    total,
    cargando,
    cargandoMas,
    error,
    errorMas,
    hayMas,
    cargarMas,
    reintentarMas,
    recargar,
  } = useBodegasPaginadas(
    {
      zona,
      busqueda: busquedaAplicada,
      // El precio se manda sólo si el rango no es el completo.
      precioMin: precioMinimo !== PRECIO_MINIMO ? precioMinimo : undefined,
      precioMax: precioMaximo !== PRECIO_MAXIMO ? precioMaximo : undefined,
    },
    { limite: vista === 'mapa' ? MAXIMO_MAPA : POR_PAGINA, esperaMs: ESPERA_MS },
  );
  useAvisarError(error, 'No se pudieron cargar las bodegas', recargar);
  useAvisarError(errorMas, 'No se pudieron cargar más bodegas', reintentarMas);
  // Sugerencias mientras se escribe: también las busca la API (5 como máximo).
  const { bodegas: sugerencias } = useBodegasPaginadas(
    { busqueda },
    { limite: 5, activo: mostrarSugerencias && Boolean(busqueda.trim()), esperaMs: ESPERA_MS },
  );

  const hayFiltrosActivos =
    zona !== null || precioMinimo !== PRECIO_MINIMO || precioMaximo !== PRECIO_MAXIMO;

  const limpiarFiltros = () => {
    setZona(null);
    setPrecioMinimo(PRECIO_MINIMO);
    setPrecioMaximo(PRECIO_MAXIMO);
  };
  const escribirBusqueda = (texto: string) => {
    setBusqueda(texto);
    setMostrarSugerencias(Boolean(texto.trim()));
    if (!texto.trim()) {
      setBusquedaAplicada('');
      setBodegaSeleccionada(undefined);
    }
  };

  const seleccionarBodega = (bodega: Bodega) => {
    Keyboard.dismiss();
    setBusqueda(bodega.nombre);
    setBusquedaAplicada(bodega.nombre);
    setBodegaSeleccionada(vista === 'mapa' ? bodega : undefined);
    setMostrarSugerencias(false);
  };

  const buscar = () => {
    Keyboard.dismiss();
    setMostrarSugerencias(false);

    if (vista === 'lista') {
      setBusquedaAplicada(busqueda.trim());
      setBodegaSeleccionada(undefined);
      return;
    }

    const consulta = normalizar(busqueda.trim());
    const bodega =
      sugerencias.find((resultado) => normalizar(resultado.nombre) === consulta) ?? sugerencias[0];
    if (bodega) seleccionarBodega(bodega);
  };

  return (
    <Screen padded={false}>
      <View style={styles.header}>
        <AppText variant="title">Explorar Bodegas</AppText>
        {cargando && <AppText>Cargando…</AppText>}
        {!cargando && !error && (
          <AppText variant="caption" color="textMuted">
            {total === 1 ? '1 bodega' : `${total} bodegas`}
          </AppText>
        )}
        {/* El error sale en el cartel. Si lo cerraste, este botón vuelve a pedir la lista. */}
        {error && <Button title="Reintentar" variant="outline" onPress={() => void recargar()} />}
        <View style={styles.searchRow}>
          <View style={styles.searchField}>
            <SearchField
              value={busqueda} //propiedad (prop) value del componente SearchField, que representa el texto actual de búsqueda
              onChangeText={escribirBusqueda} //propiedad (prop) onChangeText del componente SearchField, que se llama cuando el usuario cambia el texto de búsqueda (evento --> onChangeText)
              placeholder="Escribí una bodega y tocá buscar" //entrada de texto que se muestra cuando el campo está vacío
              onSubmitEditing={buscar} //se ejecuta cuando el usuario presiona el botón de búsqueda en el teclado
            />
          </View>
          <IconButton
            icon="filter"
            color={hayFiltrosActivos ? 'malbec' : 'text'}
            accessibilityLabel="Abrir filtros"
            onPress={() => setFiltrosAbiertos(true)}
          />
        </View>
        <SegmentedControl options={vistas} value={vista} onChange={setVista} />
        {mostrarSugerencias && sugerencias.length > 0 && (
          <View style={styles.suggestions}>
            {sugerencias.map((bodega) => (
              <Pressable
                key={bodega.id}
                accessibilityRole="button"
                accessibilityLabel={`Elegir ${bodega.nombre}`}
                onPress={() => seleccionarBodega(bodega)}
                style={styles.suggestion}
              >
                <AppText variant="body" numberOfLines={1} style={styles.suggestionName}>
                  {bodega.nombre}
                </AppText>
                <AppText variant="caption" color="textMuted" numberOfLines={1}>
                  {bodega.localidad}
                </AppText>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <FiltersSheet
        visible={filtrosAbiertos}
        zona={zona}
        precioMinimo={precioMinimo}
        precioMaximo={precioMaximo}
        onClose={() => setFiltrosAbiertos(false)}
        onZonaChange={setZona}
        onPrecioMinimoChange={setPrecioMinimo}
        onPrecioMaximoChange={setPrecioMaximo}
        onClear={limpiarFiltros}
      />

      {vista === 'mapa' ? (
        <BodegasMap
          bodegas={resultados}
          bodegaDestacada={bodegaSeleccionada}
          onBodegaPress={(bodega) =>
            router.push({ pathname: '/bodega/[id]', params: { id: bodega.id } })
          }
        />
      ) : (
        <FlatList
          data={resultados}
          keyExtractor={(bodega) => bodega.id}
          accessibilityLabel={`Resultados de bodegas: ${resultados.length}`}
          renderItem={({ item }) => (
            <BodegaCard
              bodega={item}
              //al tocar la tarjeta abre la pantalla app/bodega/[id].tsx con el id de esta bodega. No llama a la API: eso lo hace la pantalla de detalle
              onPress={() => router.push({ pathname: '/bodega/[id]', params: { id: item.id } })}
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          // Scroll infinito: cuando falta media pantalla para el final, pide la página siguiente.
          onEndReached={cargarMas}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            <PieLista
              cargandoMas={cargandoMas}
              errorMas={errorMas}
              hayMas={hayMas}
              total={total}
              onReintentar={reintentarMas}
            />
          }
          ListEmptyComponent={
            cargando ? undefined : (
              <EmptyState
                icon="search"
                title="Sin resultados"
                description="Probá con otro nombre o cambiá la zona seleccionada."
              />
            )
          }
        />
      )}
    </Screen>
  );
}

type PieListaProps = {
  cargandoMas: boolean;
  errorMas: string | null;
  hayMas: boolean;
  total: number;
  onReintentar: () => void;
};

// Pie de la lista: muestra si está cargando más, si falló o si ya se vio todo.
function PieLista({ cargandoMas, errorMas, hayMas, total, onReintentar }: PieListaProps) {
  if (cargandoMas)
    return (
      <View style={styles.footer}>
        <ActivityIndicator color={Colors.malbec} />
        <AppText variant="caption" color="textMuted">
          Cargando más bodegas…
        </AppText>
      </View>
    );
  // El error sale en el cartel. Si lo cerraste, el scroll queda frenado hasta tocar este botón.
  if (errorMas)
    return (
      <View style={styles.footer}>
        <Button title="Cargar más bodegas" variant="outline" onPress={onReintentar} />
      </View>
    );
  if (!hayMas && total > 0)
    return (
      <View style={styles.footer}>
        <AppText variant="caption" color="textMuted">
          {total === 1 ? 'Viste la única bodega' : `Viste las ${total} bodegas`}
        </AppText>
      </View>
    );
  return null;
}

type FiltersSheetProps = { //esto define el tipo de las props que recibe el componente FiltersSheet. Es un objeto con las siguientes propiedades:
  visible: boolean;
  zona: Zona | null;
  precioMinimo: Precio;
  precioMaximo: Precio;
  onClose: () => void;
  onZonaChange: (zona: Zona | null) => void;
  onPrecioMinimoChange: (precio: Precio) => void;
  onPrecioMaximoChange: (precio: Precio) => void;
  onClear: () => void;
};

function FiltersSheet({
  visible,
  zona,
  precioMinimo,
  precioMaximo,
  onClose,
  onZonaChange,
  onPrecioMinimoChange,
  onPrecioMaximoChange,
  onClear,
}: FiltersSheetProps) {
  const { zonas } = useCatalogo();

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <View style={filterStyles.modal}>
        <Pressable style={filterStyles.backdrop} onPress={onClose} />
        <View style={filterStyles.sheet} accessibilityViewIsModal>
          <View style={filterStyles.header}>
            <AppText variant="heading">Filtros</AppText>
            <Pressable accessibilityRole="button" onPress={onClear} hitSlop={8}>
              <AppText variant="bodyBold" color="malbec">
                Limpiar
              </AppText>
            </Pressable>
          </View>

          <View style={filterStyles.section}>
            <AppText variant="label" color="textMuted">
              Zona
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={filterStyles.chipsContent}
            >
              <Chip label="Todas" selected={zona === null} onPress={() => onZonaChange(null)} />
              {zonas.map((item) => (
                <Chip
                  key={item}
                  label={item}
                  selected={zona === item}
                  onPress={() => onZonaChange(item)}
                />
              ))}
            </ScrollView>
          </View>

          <View style={filterStyles.section}>
            <View style={filterStyles.priceHeader}>
              <AppText variant="label" color="textMuted">
                Rango de precio
              </AppText>
              <AppText variant="bodyBold" color="malbec">
                {formatPrecio(precioMinimo)} a {formatPrecio(precioMaximo)}
              </AppText>
            </View>
            <PriceRangeSlider
              minimum={precioMinimo}
              maximum={precioMaximo}
              onMinimumChange={onPrecioMinimoChange}
              onMaximumChange={onPrecioMaximoChange}
            />
          </View>

          <Button title="Ver resultados" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

type PriceRangeSliderProps = {
  minimum: Precio;
  maximum: Precio;
  onMinimumChange: (precio: Precio) => void;
  onMaximumChange: (precio: Precio) => void;
};

const THUMB_SIZE = 28;

function PriceRangeSlider({
  minimum,
  maximum,
  onMinimumChange,
  onMaximumChange,
}: PriceRangeSliderProps) {
  const [width, setWidth] = useState(0);
  const usableWidth = Math.max(width - THUMB_SIZE, 0);
  const positionFor = (value: Precio) =>
    THUMB_SIZE / 2 + ((value - PRECIO_MINIMO) / (PRECIO_MAXIMO - PRECIO_MINIMO)) * usableWidth;

  const minimumResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_, gesture) => {
          const next = Math.max(
            PRECIO_MINIMO,
            Math.min(
              maximum,
              Math.round(
                minimum + (gesture.dx / Math.max(usableWidth, 1)) * (PRECIO_MAXIMO - PRECIO_MINIMO),
              ),
            ),
          );
          onMinimumChange(next as Precio);
        },
      }),
    [maximum, minimum, onMinimumChange, usableWidth],
  );

  const maximumResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_, gesture) => {
          const next = Math.min(
            PRECIO_MAXIMO,
            Math.max(
              minimum,
              Math.round(
                maximum + (gesture.dx / Math.max(usableWidth, 1)) * (PRECIO_MAXIMO - PRECIO_MINIMO),
              ),
            ),
          );
          onMaximumChange(next as Precio);
        },
      }),
    [maximum, minimum, onMaximumChange, usableWidth],
  );

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const minimumPosition = positionFor(minimum);
  const maximumPosition = positionFor(maximum);

  return (
    <View>
      <View style={rangeStyles.labels}>
        <AppText variant="caption" color="textMuted">
          Desde {formatPrecio(minimum)}
        </AppText>
        <AppText variant="caption" color="textMuted">
          Hasta {formatPrecio(maximum)}
        </AppText>
      </View>
      <View style={rangeStyles.control} onLayout={onLayout}>
        <View style={rangeStyles.track} />
        <View
          style={[
            rangeStyles.selectedTrack,
            { left: minimumPosition, width: Math.max(maximumPosition - minimumPosition, 0) },
          ]}
        />
        <View
          accessibilityRole="adjustable"
          accessibilityLabel="Precio mínimo"
          style={[rangeStyles.thumb, { left: minimumPosition - THUMB_SIZE / 2 }]}
          {...minimumResponder.panHandlers}
        />
        <View
          accessibilityRole="adjustable"
          accessibilityLabel="Precio máximo"
          style={[rangeStyles.thumb, { left: maximumPosition - THUMB_SIZE / 2 }]}
          {...maximumResponder.panHandlers}
        />
      </View>
    </View>
  );
}

const rangeStyles = StyleSheet.create({
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  control: {
    height: 48,
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    top: 22,
    right: THUMB_SIZE / 2,
    left: THUMB_SIZE / 2,
    height: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.border,
  },
  selectedTrack: {
    position: 'absolute',
    top: 22,
    height: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.malbec,
  },
  thumb: {
    position: 'absolute',
    top: 10,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 3,
    borderColor: Colors.surface,
    backgroundColor: Colors.malbec,
    shadowColor: Colors.wineDark,
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});

const filterStyles = StyleSheet.create({
  modal: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(37, 37, 37, 0.35)',
  },
  sheet: {
    gap: Spacing.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  section: {
    gap: Spacing.sm,
  },
  chipsContent: {
    gap: Spacing.sm,
    paddingRight: Spacing.lg,
  },
  priceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
    gap: Spacing.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchField: {
    flex: 1,
  },
  suggestions: {
    overflow: 'hidden',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  suggestionName: {
    flex: 1,
  },
  footer: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
  },
  list: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.lg,
  },
});
