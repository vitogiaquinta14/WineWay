import type { Ruta } from '@/data/rutas';
import { crearCalendario } from '@/utils/calendario';
import * as Linking from 'expo-linking';
import { api, baseUrlAPI } from './api';

export async function exportarCalendario(ruta: Ruta) {
  //entrega el .ics, al back para despues recibir a cambio la URL donde se puede descargar.
  const { path } = await api<{ path: string }>('/calendarios', {
    method: 'POST',
    //crearCalendario es una funcion en Utils que me genera la ruta .ics
    body: { contenido: crearCalendario(ruta) },
  });
  if (!/^\/calendarios\/[a-f0-9]{64}\.ics$/.test(path)) {
    throw new Error('El servidor devolvió un enlace de calendario inválido.');
  }
  //FUNCION DE EXPO-LINKING (dependencia definida en package.json) que abre la URL en el navegador del celular.
  //después el navegador hace el GET, que trae el .ics que esta guardado en la direccion temporal del backend. Esa direccion temporal es la que se construye en el backend con la clave aleatoria que expira en 10 minutos.
  //Es como un guardarropa: el ticket (path) no es el abrigo. Para recibir el abrigo, tenés que presentar el ticket.
  await Linking.openURL(`${baseUrlAPI.replace(/\/$/, '')}${path}`);
}
