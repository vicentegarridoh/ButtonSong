# ButtonSong 🎛️🔊

Aplicación móvil tipo **soundboard (botonera de sonidos)** diseñada para teléfono (Android e iOS), pensada para disparar audios de forma instantánea con botones personalizables (colores y emojis), importación desde archivos locales o desde la web, y recorte integrado del fragmento de audio.

---

## 🎯 Qué debe hacer la aplicación

1. **Disparo instantáneo y reinicio al presionar varias veces**
   - Al tocar un botón, reproduce el sonido asignado.
   - Si se presiona el **mismo botón muchas veces seguidas**, el sonido **no se superpone ni se acumula**: detiene la reproducción anterior de ese botón y lo **reinicia desde el principio** (o desde su punto de inicio recortado).
2. **Importación de sonidos locales y desde la web**
   - **Locales**: elegir archivos de audio guardados en el teléfono (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.aac`) y copiarlos al almacenamiento interno de la app para que no dependan de archivos temporales.
   - **Web**: pegar un enlace directo a un audio o una URL web/YouTube (mediante servidor extractor auxiliar, similar al enfoque de `Buttong/server`) para descargarlo al teléfono y usarlo incluso sin conexión.
3. **Recortador de audio integrado (Audio Trimmer)**
   - Poder seleccionar el punto de inicio (`startMs`) y de fin (`endMs`) de cualquier audio importado, previsualizar el recorte antes de guardar y asignar solo ese fragmento al botón.
4. **Personalización visual de botones**
   - Elegir **color** del botón (paleta vibrante / estilo pad arcade).
   - Elegir **emoji** representativo, nombre visible y categoría/favoritos.
5. **Experiencia nativa para teléfono**
   - Interfaz táctil cómoda en pantalla vertical y horizontal, respuesta visual inmediata al presionar, indicador de qué botones están sonando y botón rápido para silenciar/detener todo.

---

## 🧱 Bases técnicas (referencia de `poketip` y `Buttong`)

Este proyecto toma la estructura y buenas prácticas ya probadas en el workspace:

- **Desde `poketip`** (estructura base de app móvil):
  - Stack **Expo + React Native + TypeScript**.
  - Configuración móvil en `app.json` (identidad de la app, `package` Android, ícono adaptativo, orientación).
  - Perfiles de compilación en `eas.json` (`development`, `preview` en formato `.apk` para instalar directo en el teléfono, y `production`).
  - Diseño responsivo adaptado a dimensiones de pantalla (`useWindowDimensions`) y flujo estándar de Expo (`AGENTS.md`: `npx expo install`, `npx tsc --noEmit`, `npx expo-doctor`, EAS Build).
- **Desde `Buttong`** (arquitectura funcional de soundboard):
  - Motor de audio con **`expo-audio`** (`createAudioPlayer`, `setAudioModeAsync`, `preload`) con lógica de detención y reinicio por botón (`audioEngine.ts`).
  - Persistencia de botones y audios en el dispositivo con **`expo-file-system`** (`storageService.ts`).
  - Selección de archivos del dispositivo con **`expo-document-picker`**.
  - Componente de recorte de rango (`AudioTrimmer.tsx`), tarjeta táctil (`SoundPadButton.tsx`) y flujo de carga (`UploadSoundView.tsx`).
  - Servidor auxiliar opcional en Node/Express + `yt-dlp` (`server/index.js`) para extraer audio desde enlaces de la web.

### Mejoras clave a considerar en `ButtonSong`
- **Menor latencia al reiniciar rápido**: mantener o reutilizar instancias de `AudioPlayer` precargadas cuando sea posible (`seekTo(startSec)` + `play()`), evitando demoras al pulsar un botón repetidamente.
- **Separación limpia de responsabilidades**: aislar motor de audio, almacenamiento, importación web/local y vistas de edición para mantener cada hito fácil de probar.
- **Resiliencia offline**: una vez importado o descargado un sonido desde la web, debe quedar guardado localmente en la app.

---

## 📁 Estructura sugerida del proyecto

```text
vicoding/ButtonSong/
├── assets/                  # Íconos, splash screen y recursos gráficos
├── src/
│   ├── components/          # Pad de botones, selector de color/emoji, recortador de audio
│   ├── services/            # Motor de audio (expo-audio) y persistencia (expo-file-system)
│   ├── types/               # Interfaces TypeScript (SoundButtonItem, categorías, config)
│   └── utils/               # Formateo de tiempos, presets iniciales, validaciones de URL
├── server/                  # (Opcional - Hito 4) Servicio Node/Express + yt-dlp para URLs web
├── App.tsx                  # Entrada principal y navegación entre tablero y editor
├── app.json                 # Configuración de Expo para Android / iOS
├── eas.json                 # Perfiles de build (APK preview y producción)
├── package.json
└── tsconfig.json
```

---

## 🗺️ Hitos Progresivos

Cada hito produce una versión funcional y verificable en el teléfono antes de pasar al siguiente.

### Hito 0 — Base del proyecto móvil
**Objetivo:** Tener la app vacía corriendo en el teléfono con Expo y lista para compilar.

- [x] Inicializar el proyecto Expo + TypeScript en `vicoding/ButtonSong`.
- [x] Configurar `app.json` (nombre `ButtonSong`, slug, `android.package`, ícono, plugin `expo-audio`) y `eas.json` (perfil `preview` como APK, siguiendo el modelo de `poketip`).
- [x] Instalar dependencias base con `npx expo install`: `expo-audio`, `expo-file-system`, `expo-document-picker`, `expo-status-bar`.
- [x] Verificar `npx tsc --noEmit` (pendiente probar arranque interactivo con `npx expo start` en tu teléfono/emulador).

**Criterio de término:** La app abre sin errores en Expo Go o Development Build y pasa la verificación de TypeScript.

---

### Hito 1 — Motor de audio y tablero con reinicio instantáneo
**Objetivo:** Presionar botones que reproduzcan sonidos y se reinicien al pulsarlos repetidas veces.

- [x] Definir el tipo `SoundButtonItem` (`id`, `name`, `emoji`, `color`, `uri`, `startMs`, `endMs`, `durationMs`, `sourceType`, `createdAt`).
- [x] Implementar `audioEngine` usando `expo-audio`:
  - Configurar `setAudioModeAsync` para reproducir incluso en modo silencio.
  - Precargar los sonidos del tablero.
  - Garantizar la regla principal: **si el mismo botón ya está sonando, detener/limpiar o rebobinar a `startMs` y volver a reproducir desde cero sin superponer el mismo sonido**.
- [x] Crear el componente `SoundPadButton` en una grilla adaptable al ancho del teléfono, con animación de pulsación y estado visual cuando está sonando.
- [x] Incluir 4–6 sonidos de ejemplo/presets para validar la respuesta táctil y el reinicio rápido.
- [x] Agregar un botón de **"Detener todo"** en la cabecera.

**Criterio de término:** Al pulsar un botón 10 veces seguidas rápidamente, el audio se reinicia limpiamente cada vez sin eco ni duplicación.

---

### Hito 2 — Personalización (Colores, Emojis) y Persistencia Local
**Objetivo:** Poder crear, editar y organizar botones con colores, emojis y guardado permanente.

- [x] Implementar `storageService` con `expo-file-system` para guardar y cargar el listado de botones en JSON dentro del directorio de documentos de la app.
- [x] Construir el formulario de creación/edición de botón:
  - Campo de nombre del botón.
  - Selector de **color** (paleta predefinida + vista previa del botón).
  - Selector de **emoji** (grilla rápida + posibilidad de escribir cualquier emoji desde el teclado del teléfono).
  - Categoría y opción de favorito.
- [x] Permitir editar o eliminar un botón existente (por ejemplo, con pulsación larga o botón de edición).
- [x] Añadir filtro por categoría / favoritos y barra de búsqueda.

**Criterio de término:** Los botones creados o personalizados (color, emoji, nombre) persisten al cerrar y volver a abrir la app.

---

### Hito 3 — Importación de sonidos locales y Recortador de audio
**Objetivo:** Cargar cualquier audio del teléfono, cortar el fragmento deseado y asignarlo a un botón.

- [x] Integrar `expo-document-picker` para seleccionar archivos de audio locales (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.aac`).
- [x] Copiar el archivo seleccionado a una carpeta privada persistente dentro de `FileSystem.documentDirectory` (evitando que se pierda si se limpia la caché).
- [x] Implementar el componente `AudioTrimmer`:
  - Mostrar duración total del audio y rango seleccionado (`startMs` y `endMs`).
  - Controles deslizantes/arrastrables e inputs numéricos de ajuste fino (en segundos/décimas).
  - Botón de **Previsualizar recorte** que reproduzca únicamente desde `startMs` hasta `endMs`.
  - Límite máximo de **1 minuto (60 s)** por botón: al importar o recortar un audio más largo, el final queda bloqueado en un máximo de 1 minuto desde el inicio.
- [x] Conectar `audioEngine` para que, al reproducir el botón en el tablero, inicie en `startMs` y corte automáticamente al llegar a `endMs`.
- [x] Limpiar el archivo local del almacenamiento si se elimina el botón dueño de ese audio.

**Criterio de término:** Se puede elegir una canción o audio largo del teléfono, recortar un tramo de 2 segundos, asignarlo a un botón con color y emoji, y al presionarlo repetidas veces solo suena y se reinicia ese tramo exacto.

---

### Hito 4 — Importación de sonidos desde la Web
**Objetivo:** Traer sonidos desde internet (URLs directas o enlaces web/video) directamente hacia la app.

- [x] **Modo URL directa**: permitir pegar el enlace de un archivo de audio (`.mp3`, `.wav`, etc.), validarlo, descargarlo localmente con `expo-file-system` y enviarlo al recortador de audio (Hito 3, con límite de 1 minuto).
- [x] **Modo Extractor Web / YouTube (servidor auxiliar)**:
  - Levantar un servicio ligero en `server/` (Express + `yt-dlp` / `ffmpeg`, basado en `Buttong/server`) que reciba una URL, extraiga el audio y lo sirva temporalmente por red local.
  - Permitir configurar o detectar la IP del servidor desde la app y probar conexión (`/api/health`).
  - Una vez extraído, descargarlo al almacenamiento permanente del teléfono y abrirlo en el `AudioTrimmer` para cortar la parte deseada (máximo 1 minuto) antes de crear el botón.
- [x] Manejar estados de descarga (progreso/spinner), errores de red, URLs inválidas y límite de duración.

**Criterio de término:** Desde una URL web, el audio se descarga al teléfono, se recorta el fragmento útil y queda guardado en el tablero funcionando 100% offline.

---

### Hito 5 — Pulido móvil, rendimiento y compilación (APK)
**Objetivo:** Llevar la aplicación a un estado estable para uso diario en el teléfono.

- [x] Optimizar latencia de disparo (precarga de buffers/players al iniciar y limpieza correcta de memoria al desmontar o eliminar botones).
- [x] **Apartado independiente para editar/gestionar botones**: quitar el botón de edición (`✏️`) y cualquier acción de edición de la pantalla principal del tablero; mover la creación, edición, recorte y eliminación de botones a una pestaña/apartado separado.
- [x] **Rediseño visual completo de la UI/UX**: renovar la interfaz para que se vea moderna, pulida y pensada para teléfono (pads limpios y expresivos, mejor jerarquía visual, navegación inferior cómoda, animaciones/estados claros y reemplazo de `SafeAreaView` por `react-native-safe-area-context`).
- [x] Mejorar UX táctil: soporte opcional de vibración suave (`expo-haptics`), soporte correcto en distintos tamaños de pantalla y orientación portrait/landscape.
- [x] Diseñar ícono de la app, adaptive icon y splash screen en `assets/` + `app.json`.
- [x] Ejecutar diagnóstico (`npx tsc --noEmit`).
- [ ] Generar el instalador Android (`.apk`) con `eas build --profile preview --platform android` y probarlo en un teléfono físico.

**Criterio de término:** APK instalado en teléfono físico, funcionando sin necesidad de computadora conectada (salvo si se usa el servidor auxiliar para nuevas descargas de YouTube).

---

### Hito 6 — Exportar e importar paquetes de botones
**Objetivo:** Poder compartir uno o varios botones con amigos en un solo archivo `.bsong.json` (incluyendo audio, color, emoji, recorte y categoría).

- [x] **Hito 6.1 — Exportación y compartición (`packService` + `PackShareModal`)**:
  - Empaquetar los botones elegidos (1 botón, favoritos, creados o todos) junto con sus categorías y audio embebido en formato `buttonsong-pack-v1` (`.bsong.json`).
  - Compartir el archivo directamente mediante el menú nativo (`expo-sharing`) hacia WhatsApp, Telegram, Drive o archivos locales.
- [x] **Hito 6.2 — Importación en un toque**:
  - Seleccionar archivos `.bsong.json` con `expo-document-picker`, validar formato, recrear audios en `Paths.document/buttonsong_sounds/`, crear categorías faltantes sin duplicados y precargar los botones en el tablero.

---

### Hito 7 — Estilos y Temas
**Objetivo:** Permitir personalizar la apariencia general de la app con distintos temas visuales.

- [x] **Modo Claro / Oscuro**:
  - Sistema centralizado de temas (colores de fondo, tarjetas, textos, barra inferior y `StatusBar`).
  - Selector para cambiar entre **Claro** y **Oscuro** desde **🛠️ Estudio**, con guardado persistente de la preferencia elegida.
- [x] **Estilo Pastel**:
  - Tarjetas completas en tonos pastel suaves con base 3D profunda, fondo crema cálido (`#FAF7F2`), botón coral de Detener y píldoras de categorías en colores pastel individuales.
- [x] **Estilo Retro / Pixel 8-Bit**:
  - Estética arcade/consola clásica con bordes rectos (sin redondeo), sombra sólida desplazada estilo 8-bit y paleta retro de alto contraste.

---

### Hito 8 — Grabación directa desde el micrófono
**Objetivo:** Permitir grabar voz, bromas o sonidos en vivo desde el teléfono y convertirlos en un botón recortable.

- [ ] Solicitar permisos de micrófono (`requestRecordingPermissionsAsync` de `expo-audio`) y configurar `allowsRecording: true`.
- [ ] Agregar acceso rápido **🎙️ Grabar** en **🛠️ Estudio** y pestaña de grabación dentro de `ButtonEditorModal`:
  - Botón para iniciar/detener grabación con cronómetro en vivo (máximo 1 minuto) e indicador visual de grabación activa.
  - Guardar la grabación en `Paths.document/buttonsong_sounds/` y cargarla automáticamente en el `AudioTrimmer` para recortarla, darle color/emoji y guardarla.

---

### Hito 9 — Reordenar botones y Botón aleatorio
**Objetivo:** Tener control total del orden del tablero y poder disparar sonidos al azar.

- [ ] **Reordenar botones en `🛠️ Estudio`**:
  - Controles para subir/bajar botones (o mover al principio) y guardar el orden personalizado en `storageService`.
- [ ] **Botón aleatorio (`🎲 Sorpresa`)**:
  - Botón rápido en la cabecera del tablero (o modo configurable) que elija y reproduzca un sonido al azar de la categoría/filtro activo actual (evitando repetir el mismo dos veces seguidas si hay más de uno).

---

### Hito 10 — Nivelación de volumen (Extra Final)
**Objetivo:** Que todos los sonidos del tablero suenen a un volumen equilibrado entre sí.

- [ ] Control de volumen/ganancia individual por botón (0% a 100%) conectado a `player.volume` en `audioEngine` y editable desde `ButtonEditorModal`.
- [ ] Normalización automática de volumen (`loudnorm`) para audios procesados en `server/` (YouTube/Web) y análisis/ajuste de nivel en audios locales WAV/importados para evitar diferencias bruscas entre botones.

---

## 🛠️ Comandos útiles (flujo Expo / EAS)

```bash
# Instalar una librería compatible con la versión de Expo
npx expo install <paquete>

# Iniciar servidor de desarrollo
npx expo start

# Verificar tipos TypeScript y salud del proyecto
npx tsc --noEmit
npx expo-doctor

# Generar APK instalable en la nube con EAS
npx eas-cli@latest build --profile preview --platform android
```
