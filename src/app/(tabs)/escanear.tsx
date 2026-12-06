import { CameraViewfinder } from '@/components/escanear/camera-viewfinder';
import { ResultadoCard } from '@/components/escanear/resultado-card';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { StarRating } from '@/components/ui/star-rating';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { identificarVino, type VinoAPI, type VinoIdentificado } from '@/data/vinos';
import { api } from '@/services/api';
import { ErrorAPI } from '@/services/api-core';
import { useCava } from '@/state/cava-context';
import { useSesion } from '@/state/sesion-context';
import { avisarError } from '@/utils/avisar-error';
import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

type ResultadoEscaneo =
  | { origen: 'CATALOGO'; vino: VinoAPI }
  | {
      origen: 'CAVA';
      vino: {
        id: string;
        nombre: string;
        bodegaNombre: string | null;
        cepasTexto: string | null;
        tipo: string | null;
        descripcion: string | null;
      };
    }
  | {
      origen: 'SEPA' | 'JUMBO' | 'BORRACHINES';
      vino: { codigoBarras: string; nombre?: string; bodegaNombre?: string; cepasTexto?: string; tipo?: string };
    };

export default function EscanearScreen() {
  //hook de navegacion 
  const focused = useIsFocused();
  //valor que viene de SesionProvider
  const { sesionIniciada } = useSesion();
  //funciones que vienen de cava-context. 
  const { guardarVino, guardarManual } = useCava();
  // 
  const bloqueado = useRef(false);
  //estados, llaman a useState para guardar el estado de la pantalla. CUando algo cambia, React vuelve a renderizar la pantalla con los nuevos valores de estado.
  const [fase, setFase] = useState<'camara' | 'procesando' | 'resultado' | 'rechazado' | 'manual'>(
    'camara',
  );
  const [codigo, setCodigo] = useState('');
  const [vino, setVino] = useState<VinoIdentificado | null>(null);
  // Sólo el aviso «no encontramos el vino», que guía la carga manual: los errores salen en el cartel.
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [nota, setNota] = useState('');
  const [anada, setAnada] = useState('');
  const [nombre, setNombre] = useState('');
  const [bodega, setBodega] = useState('');
  const [cepas, setCepas] = useState('');
  const [tipo, setTipo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');
  const [encontradoAfuera, setEncontradoAfuera] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const buscar = async (valor: string) => {
    if (bloqueado.current || !valor.trim()) return;
    //solo una consulta a la vez: si ya hay una en curso, no hace nada. Esto evita que el usuario haga varias consultas seguidas y se sobrecargue el servidor.
    bloqueado.current = true;
    setCodigo(valor.trim());
    setFase('procesando');
    setError(null);
    try {
      const resultado = await api<ResultadoEscaneo>(
        `/vinos/escaneo/${encodeURIComponent(valor.trim())}`,
      );
      switch (resultado.origen) {
        case 'CATALOGO':
          setVino(identificarVino(resultado.vino));
          setFase('resultado');
          break;
        case 'CAVA':
          setVino({
            vinoManualId: resultado.vino.id,
            nombre: resultado.vino.nombre,
            bodega: resultado.vino.bodegaNombre ?? '',
            varietal: resultado.vino.cepasTexto ?? '',
            region: '',
            tipo: resultado.vino.tipo ?? undefined,
            descripcion: resultado.vino.descripcion ?? undefined,
          });
          setFase('resultado');
          break;
        case 'SEPA':
        case 'JUMBO':
        case 'BORRACHINES':
          setNombre(resultado.vino.nombre ?? '');
          setBodega(resultado.vino.bodegaNombre ?? '');
          setCepas(resultado.vino.cepasTexto ?? '');
          setTipo(resultado.vino.tipo ?? '');
          setEncontradoAfuera(true);
          setFase('manual');
          break;
      }
    } catch (e) {
      if (e instanceof ErrorAPI && e.status === 404) {
        setError(`No encontramos un vino para el código ${valor.trim()}. Podés cargarlo en tu cava.`);
        setFase('manual');
      } else if (e instanceof ErrorAPI && e.codigo === 'BUSQUEDA_EXTERNA_NO_DISPONIBLE') {
        avisarError('No se pudo buscar el vino', e.message);
        setFase('manual');
      } else {
        avisarError(
          'No se pudo identificar el código',
          e instanceof Error ? e.message : 'No pudimos completar la búsqueda.',
        );
        setFase('rechazado');
      }
    } finally {
      bloqueado.current = false;
    }
  };

  const reiniciar = () => {
    setFase('camara');
    setVino(null);
    setError(null);
    setCodigo('');
    setRating(0);
    setNota('');
    setAnada('');
    setNombre('');
    setBodega('');
    setCepas('');
    setTipo('');
    setDescripcion('');
    setPrecio('');
    setEncontradoAfuera(false);
  };
  const guardar = async (manual: boolean) => {
    setGuardando(true);
    setError(null);
    try {
      const extras = {
        valoracion: rating || null,
        nota: nota || null,
        anada: anada ? Number(anada) : undefined,
      };
      if (manual)
        await guardarManual({
          nombre,
          bodegaNombre: bodega || undefined,
          cepasTexto: cepas || undefined,
          tipo: tipo || undefined,
          descripcion: descripcion || undefined,
          precioCentavos: precio ? Math.round(Number(precio.replace(',', '.')) * 100) : undefined,
          codigoBarras: codigo || undefined,
          ...extras,
        });
      else await guardarVino(vino!, rating || null, nota, anada ? Number(anada) : undefined);
      reiniciar();
      router.navigate('/mi-cava');
    } catch (e) {
      avisarError('No se pudo guardar el vino', (e as Error).message);
    } finally {
      setGuardando(false);
    }
  };
  return (
    <Screen scroll>
      <View style={{ gap: Spacing.lg, paddingVertical: Spacing.lg }}>
        <AppText variant="title">Escanear vino</AppText>
        <AppText variant="caption">
          Enfocá el código de barras de la botella.
        </AppText>
        {!sesionIniciada && (
          <Button
            title="Iniciar sesión para guardar en cava"
            onPress={() => router.push('/login')}
          />
        )}
        

        <CameraViewfinder
          active={focused && fase === 'camara'}
          procesando={fase === 'procesando'}
          //la llama onBarcodeScanned cuando la cámara detecta un código de barras.
          // expo-camera llama a esto al detectar un código; r.data es el código y buscar() lo consulta al backend.
          onBarcodeScanned={(r) => void buscar(r.data)}
        />
        


        {error && <AppText color="malbec">{error}</AppText>}
        {fase === 'camara' && (
          <>
            <TextField
              label="Código de barras (también podés escribirlo)"
              value={codigo}
              onChangeText={setCodigo}
            />
            <Button title="Buscar código" onPress={() => void buscar(codigo)} />
            <Button
              title="Cargar vino manualmente"
              variant="outline"
              onPress={() => setFase('manual')}
            />
          </>
        )}
        {fase === 'rechazado' && (
          <Button title="Volver a escanear" variant="outline" onPress={reiniciar} />
        )}
        {(fase === 'resultado' || fase === 'manual') && (
          <>
            <Button title="Volver a escanear" variant="outline" onPress={reiniciar} />
            <TextField
              label="Añada personal (opcional)"
              value={anada}
              onChangeText={setAnada}
              keyboardType="number-pad"
              maxLength={4}
            />
          </>
        )}
        {fase === 'resultado' && vino && (
          <ResultadoCard
            vino={vino}
            rating={rating}
            nota={nota}
            onRatingChange={setRating}
            onNotaChange={setNota}
            onGuardar={() => void guardar(false)}
            guardando={guardando || !sesionIniciada}
          />
        )}
        {fase === 'manual' && (
          <>
            <AppText variant="heading">
              {encontradoAfuera ? 'Encontramos este vino' : 'Vino privado fuera del catálogo'}
            </AppText>
            {encontradoAfuera && (
              <AppText variant="caption">
                Si querés, completá lo que falta y guardalo en tu cava.
              </AppText>
            )}
            <TextField label="Nombre (obligatorio)" value={nombre} onChangeText={setNombre} />
            <TextField label="Bodega (opcional)" value={bodega} onChangeText={setBodega} />
            <TextField label="Cepas (opcional)" value={cepas} onChangeText={setCepas} />
            <TextField label="Tipo (opcional)" value={tipo} onChangeText={setTipo} />
            <TextField
              label="Descripción (opcional)"
              value={descripcion}
              onChangeText={setDescripcion}
            />
            <TextField
              label="Precio ARS (opcional)"
              value={precio}
              onChangeText={setPrecio}
              keyboardType="decimal-pad"
            />
            <AppText>Valoración opcional</AppText>
            <StarRating value={rating} onChange={setRating} />
            <TextField label="Nota privada (opcional)" value={nota} onChangeText={setNota} />
            <Button
              title={guardando ? 'Guardando…' : 'Guardar vino en mi cava'}
              disabled={!nombre.trim() || guardando || !sesionIniciada}
              onPress={() => void guardar(true)}
            />
          </>
        )}
      </View>
    </Screen>
  );
}
