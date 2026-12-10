# Nucleus V0.9.7 — Listening Core & Agent Hub

## Actualización desde V0.9.5
1. Sal de Nucleus por la bandeja del sistema. Copia tu perfil de Nucleus en `%APPDATA%` a una carpeta segura.
2. Extrae por completo `Nucleus-Actualizar-v0.9.7.zip` y ejecuta `Actualizar-Nucleus.bat`.
3. Introduce la ruta de la carpeta original con `package.json` y `src`. El nombre exterior de la carpeta no importa.
4. Ejecuta `Abrir-Nucleus.bat` desde el proyecto original y comprueba que la barra lateral indique V 0.9.7.
5. Si todo funciona, cierra Nucleus, ejecuta `Construir-Instalador.bat` y abre `dist`. Instala el nuevo `Nucleus Setup 0.9.7.exe`. El ZIP no trae un EXE compilado.

## Música
- Selecciona el reproductor activo. Nucleus consulta GSMTC de Windows. Si un proveedor no admite siguiente/anterior o desplazamiento de posición, estos controles pueden deshabilitarse o mostrar el rechazo del proveedor. No se envían comandos a otras sesiones por accidente.
- Volumen general: se corrigió la llamada IPC (la interfaz exponía `volume()` y el código llamaba `volume.request()`). La barra aplica el valor al soltarla. No cambia el volumen individual de Apple Music.
- Si no funciona, reproduce una pista y ejecuta `Diagnostico-Multimedia.bat` desde la carpeta fuente. Solo consulta el volumen, capacidades del reproductor y presencia de portada; no cambia nada. Comparte el resultado si quieres diagnosticarlo.
- La portada real tiene prioridad, con paisaje local si no se recibe una imagen compatible. La versión anterior podía rechazar imágenes mayores de 512 KiB; el límite se amplió a 2 MiB.
- El nuevo reproductor completo incluye barra de posición interactiva; el acceso rápido tiene controles centrados y volumen vertical.

## Novedades 0.9.7
- Conexiones de agentes exclusivamente en Ajustes → Servicios de IA. El panel de agentes muestra las sesiones y métricas disponibles sin formularios de conexión.
- En reproducción, ambos bots adoptan el estado musical con notas y movimiento suave; no duermen. Al pausar o terminar, comienza un nuevo plazo de 30 s de inactividad (salvo enfoque activo). La animación es decorativa, no sigue el audio real.
- Doce portadas vectoriales locales, estables por pista, con paisajes y motivos musicales. Se muestran al faltar la imagen real o fallar su carga; galería en Ajustes → Música y multimedia.
- No se cambian los conectores ni las autorizaciones de 0.9.6.

## Agentes IA
En Nucleus: **Ajustes → Servicios de IA**. Pulsa Preparar conexión. Se abrirá la carpeta `connectors` en el perfil de Nucleus. Los scripts no solicitan contraseñas ni leen archivos de autenticación. No se inicia ninguna tarea ni se compran créditos.

### Claude Code
1. Instala el CLI oficial siguiendo https://code.claude.com/docs/en/overview. En terminal, ejecuta `claude --version` y luego `claude` para iniciar sesión con tu cuenta.
2. Cierra sesiones activas del CLI antes de cambiar su configuración.
3. Desde la carpeta de conectores que abre Nucleus, ejecuta `Conectar-Claude.bat` y confirma. Añade hooks locales y hace copia de seguridad de `%USERPROFILE%\.claude\settings.json`. Si ya tienes una statusLine, la conserva; para enviar métricas, integra manualmente el fragmento `Claude-settings-fragment.json` en tu configuración, evitando duplicados.
4. Abre Claude Code de nuevo y revisa los hooks con `/hooks`. Envía una tarea de prueba. Nucleus mostrará actividad a partir de los eventos del CLI, herramientas (nombre), proyecto, modelo y tareas completadas cuando el hook correspondiente exista. Los datos de contexto, coste estimado de sesión y ventanas de uso llegan desde statusLine cuando Claude los proporciona.
5. Las sesiones web o de escritorio que no ejecutan estos hooks no se monitorizan automáticamente. Los datos pueden quedar antiguos si no se reciben nuevos eventos. No se almacenan prompts ni transcripciones; los títulos de tareas, si están disponibles, sí se guardan localmente.
Documentación: https://code.claude.com/docs/en/hooks y https://code.claude.com/docs/en/statusline.

### Codex
1. Instala el CLI siguiendo la documentación oficial: https://developers.openai.com/codex/cli/. En terminal ejecuta `codex --version`, después `codex login` y sigue el inicio de sesión oficial con tu cuenta.
2. En la carpeta de conectores, ejecuta `Conectar-Codex.bat` y confirma. Añade hooks a `%USERPROFILE%\.codex\hooks.json` (o CODEX_HOME), preservando los existentes y creando respaldo. Si ya tienes hooks inline en config.toml, revisa que no haya duplicados.
3. Reinicia Codex. Revisa y confía únicamente en los hooks de Nucleus que hayas leído, con `/hooks` o el gestor correspondiente.
4. Ejecuta `Consultar-Codex.bat`. El script usa `codex app-server` y solicitudes de solo lectura: `thread/list`, `account/rateLimits/read`, `account/usage/read`. Muestra hasta 15 sesiones recientes y los datos de límites, uso y créditos de reinicio que se devuelvan. Repite el BAT cuando necesites actualizar la consulta (caduca tras diez minutos). No inicia turnos ni consume créditos de reinicio. Si algún método no está disponible, muestra datos parciales. Los hooks pueden informar de actividad en las sesiones locales compatibles; una instancia aparte de app-server no puede garantizar el estado activo de todas las sesiones de otras instancias o de la nube.
5. Si no quieres modificar hooks, puedes usar únicamente `Consultar-Codex.bat`. Para consultar la interfaz de la cuenta directamente, usa el botón Ver consumo.
Documentación: https://developers.openai.com/codex/app-server/ y https://developers.openai.com/codex/hooks/.

### Otros servicios
Pulsa Preparar archivos y consulta `Ejemplo-otro-agente.json`. Crea un archivo JSON por fuente dentro de `agent-inbox` (junto a `connectors`, no dentro). Actualiza `updatedAt` con fecha ISO real; los datos genéricos se consideran antiguos tras dos minutos. Es un formato de intercambio, no un conector automático de servicios remotos. No guardes secretos. Se pueden mostrar nombre, estado, proyecto, modelo, contexto, ventanas de uso y tareas si son suministrados.

### Desconectar
Cierra el proveedor, restaura el respaldo si no has hecho otros cambios posteriores o elimina solo las entradas de hooks de Nucleus y su statusLine si la usa. Borra los archivos de esa fuente en `agent-inbox`. Si actualizas Nucleus, vuelve a preparar los archivos del conector desde la interfaz para instalar la última versión de los scripts.

## Validación y límites
26 pruebas Node superadas, una omitida por falta de ical.js. Prueba de navegador con datos simulados: apertura rápida, siguiente, volumen, seek, sueño y comprobación del menú de agentes. No se ejecutó PowerShell/Core Audio/GSMTC en Windows ni se conectó a cuentas reales. Los servicios web sin hooks y los datos de cuenta que el proveedor no exponga quedan fuera de la integración. Los créditos de reinicio no equivalen a saldo monetario. Conserva tus datos y prueba antes de compilar el EXE.
