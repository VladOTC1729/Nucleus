# Nucleus V0.5 · Calendar Connect

**Para actualizar 0.4 y usar las cuatro conexiones, lee [ACTUALIZACION.md](ACTUALIZACION.md).** La conexión Apps Script admite creación opcional de eventos, no edición ni borrado. Las instrucciones de 0.4 que siguen se conservan como referencia para música, OAuth y funciones generales.

# Nucleus V0.4 — Island Expand + Música

## Novedades
- Pestaña de 112 × 28 px: pasa el cursor durante 160 ms para mostrar la vista rápida; mantenlo otros 950 ms en el centro para desplegar el panel completo. Al salir se repliega tras 650 ms; puedes fijarlo o abrirlo con un clic/Ctrl+Alt+N. Los controles rápidos no fuerzan el despliegue.
- Música: usa la API Global System Media Transport Controls de Windows 10 (1809+) / Windows 11 mediante Windows PowerShell 5.1. No requiere API key, cuenta adicional ni SDK. Abre Apple Music (web o aplicación), YouTube Music (Chrome/Edge), Spotify u otro reproductor y reproduce una pista; si Windows expone la sesión, aparecerá en Nucleus. Elige Automático o una fuente en Música. Puedes desactivar la detección en Ajustes.
- La información de reproducción, portada, progreso y botones dependen de lo que entregue el reproductor; el visualizador es decorativo y no mide el audio. Los navegadores pueden identificar la sesión por su nombre, no por el servicio, y varias sesiones con fuente y título idénticos no se controlan por seguridad. No se reproduce audio dentro de Nucleus, no se descargan canciones ni se accede a bibliotecas.
- Si no aparece una sesión, comprueba que Windows muestre los controles multimedia del reproductor y pulsa Actualizar. Si no funciona, prueba otro navegador/reproductor; las políticas corporativas pueden bloquear PowerShell.
- Demo HTML: música simulada, sin audio ni conexión real; se pueden probar las tres etapas y los botones.
- Instalación: cierra la versión anterior, extrae el ZIP, ejecuta Abrir-Nucleus.bat. Node.js LTS requerido. El código nativo multimedia requiere prueba en Windows; no se incluye EXE precompilado. Se conserva el mismo identificador de aplicación y almacenamiento. Haz una copia de seguridad antes de actualizar.

---

# Nucleus Windows · V0.3 — Multicalendario

Proyecto completo en código fuente (Electron, HTML, CSS y JavaScript). Conserva los cinco módulos, la isla y todas las animaciones de V0.2. No es un instalador compilado.

## Probar sin instalación
Abre `Nucleus-Demo.html` con Chrome o Edge. En Ajustes > Mis calendarios elige Personal, Trabajo o Estudios. Las agendas son ficticias, no se contacta a ningún proveedor. Cambia a Inicio o Tareas y observa cómo cambia la agenda, mientras las tareas locales y hábitos se conservan. `Nucleus-Animaciones.html` contiene el laboratorio de animaciones original.

## Instalar en Windows 10/11 x64
1. Cierra la versión anterior desde el icono de bandeja > Salir. Haz copia de seguridad de tus datos de aplicación (normalmente `%APPDATA%\nucleus-desktop` o `%APPDATA%\Nucleus`; conserva el perfil que realmente usa tu instalación).
2. Descarga e instala Node.js LTS desde https://nodejs.org/ (22 o superior).
3. Extrae la carpeta completa y ejecuta `Abrir-Nucleus.bat`. La primera vez necesita internet para descargar dependencias. Si estás sustituyendo una instalación anterior, copia todos los archivos de la nueva versión y conserva los datos de usuario.
4. Alternativa: abre CMD o PowerShell en esa carpeta y ejecuta `npm.cmd install` y `npm.cmd start`.
5. Coloca el cursor sobre la isla superior para abrirla. Pin para mantenerla abierta; Esc para contraer; Ctrl+Alt+N para mostrarla. El menú de bandeja permite ocultarla o salir.

Para generar un EXE, ejecuta `Construir-Instalador.bat` o `npm.cmd install` y `npm.cmd run build:win`. El resultado se crea en `dist/`. El instalador no está firmado. No desactives las protecciones de Windows; verifica y firma el instalador antes de distribuirlo. La opción de inicio automático con Windows corresponde a la versión empaquetada.

## Ajustes > Mis calendarios
- Calendario activo: elige una agenda o Sin calendario. Nucleus muestra solo los eventos de la agenda elegida en Inicio, Tareas y los avisos. No borra las tareas locales ni cambia el tablero original.
- Actualizar: consulta la agenda ahora. Las suscripciones y Google se vuelven a consultar aproximadamente cada 15 minutos mientras la aplicación permanece abierta. Si hay errores se muestran; puede mantenerse la última lectura de esa fuente, identificada por su fecha. No se garantiza actualización inmediata por parte del proveedor.
- Puedes guardar varias cuentas Google y varias suscripciones o archivos ICS. Se conserva la selección entre reinicios. Los archivos ICS importados son copias estáticas: para actualizarlos, elimina la fuente anterior e importa el archivo actualizado.

### Google Calendar — varias cuentas y agendas
1. En https://console.cloud.google.com/ crea o selecciona un proyecto. Habilita Google Calendar API y Google Sheets API (la aplicación también solicita permiso de lectura de Sheets para el tablero anterior).
2. Configura Google Auth Platform y la pantalla de consentimiento. Si es externa en modo de pruebas, añade los correos de cada cuenta como usuarios de prueba. Los refresh tokens de proyectos en modo de pruebas pueden caducar; reconecta cuando se solicite.
3. Crea un cliente OAuth de tipo **Aplicación de escritorio**, descarga su JSON (`installed`).
4. En Nucleus > Ajustes > Mis calendarios > Google · cuenta principal, pulsa JSON OAuth y selecciona ese archivo. Después pulsa Conectar y elige tu cuenta en el navegador. La app utiliza OAuth con PKCE y redirección local a 127.0.0.1; nunca solicita tu contraseña. Acepta solo los permisos de lectura si reconoces tu proyecto.
5. Nucleus consulta la lista de calendarios accesibles a esa cuenta. Selecciona el que quieras en el desplegable Calendario activo. Buscar agendas actualiza esa lista (por ejemplo, al añadir un calendario compartido en Google). No necesitas copiar IDs manualmente.
6. Para otra cuenta, escribe un nombre en Añadir cuenta. Se reutilizan las credenciales OAuth de la cuenta principal si ya existen; puedes importar otro JSON en la nueva cuenta. Pulsa Conectar y selecciona el correo correspondiente. Sus tokens se guardan por separado. Reconectar puede cambiar la identidad de la cuenta: se descarta su caché anterior.
7. Desconectar elimina el token local; Quitar elimina además un perfil adicional. Revoca permisos del lado de Google si lo deseas en https://myaccount.google.com/permissions.

### Outlook / Microsoft 365
En Outlook web, Ajustes > Calendario > Calendarios compartidos > Publicar un calendario, elige una agenda y permisos y copia el vínculo **ICS** (no el HTML), si la organización lo permite. En Nucleus, Otros calendarios > Nombre > Enlace ICS/webcal > Añadir suscripción. No es integración OAuth con Microsoft Graph: la lectura depende de que exista un enlace iCalendar accesible sin credenciales.
Referencia: https://support.microsoft.com/es-es/outlook/compartir-el-calendario-en-outlook-com

### Apple iCloud
En la interfaz de Calendario de iCloud, comparte la agenda mediante un enlace de calendario público solo si aceptas el riesgo de hacerlo. Copia el vínculo webcal/HTTPS y añádelo en Otros calendarios. No hay autenticación CalDAV ni acceso directo a calendarios privados de Apple.

### Otros servicios / archivos
Cualquier proveedor que ofrezca un feed iCalendar HTTPS/webcal compatible puede añadirse con el mismo formulario. No se admiten HTML, HTTP sin cifrar ni enlaces que requieran iniciar sesión mediante el navegador. También puedes importar un archivo .ics desde el selector de archivos. El límite es 8 MB por fuente y 2,000 eventos por consulta; la agenda abarca hoy y seis días adicionales. Se usa ical.js 2.2.1 para interpretar iCalendar y recurrencias; calendarios con zonas horarias personalizadas incompletas, excepciones complejas o series muy extensas pueden presentar limitaciones. Exporta/importa nuevamente un archivo si cambia.

**Privacidad:** una URL ICS puede actuar como una llave de acceso a los eventos. No la compartas. No publiques una agenda sensible si no deseas que quien tenga el enlace pueda leerla. Las URLs, copias de archivos y perfiles adicionales se guardan cifrados mediante Electron safeStorage si está disponible; los tokens OAuth se guardan cifrados por cuenta. Si no está disponible, las conexiones nuevas solo duran la sesión. El resumen de eventos y tareas se guarda localmente en el perfil de la app, no cifrado por este proyecto. No se envía a ChatGPT ni a un servidor de Nucleus. Las solicitudes se hacen a los proveedores elegidos.

## Tablero anterior de Google Sheets
Independiente de la agenda seleccionada. Usa la cuenta Google principal, la URL/ID del tablero, rango `Tareas!A1:Z1000` o el que corresponda y nombres de columnas si no se detectan. Pulsa Guardar y sincronizar. La aplicación lee los datos sin cambiar Apps Script, IDs, dependencias ni reglas de sincronización. Las tareas rápidas se editan localmente; los eventos OAuth/ICS y tareas remotas son **solo lectura**. Si quieres modificar eventos, hazlo en su servicio de origen. Las agendas ICS no permiten crear ni editar eventos en su proveedor.

## Pruebas
`npm.cmd test` ejecuta pruebas de temporizador, hábitos/fechas, tablero, URL ICS, transporte simulado, lista paginada Google, aislamiento de cuentas y recurrencias ICS (requiere instalar ical.js). En el entorno de desarrollo pasaron nueve pruebas y la de interpretación ICS quedó omitida porque no se pudo instalar la dependencia por falta de conexión a npm. Se comprobó en Chromium la selección entre tres agendas ficticias, el aislamiento de sus eventos, la desactivación del calendario y la conservación de tareas y animación de hábitos. No se ha probado con cuentas reales, feeds reales ni una ventana nativa Windows, y no se entrega un EXE precompilado.

## Archivos
`src/calendar-ui.js`: gestor de calendarios y selección. `src/calendars.js`: perfiles, feeds y parser ICS. `src/google.js`: OAuth y Google APIs. `src/main.js`, `src/preload.js`: ventana e IPC. `src/bot.css`, `src/style.css`: identidad y animaciones. `src/renderer.js`, `src/model.js`: módulos existentes. `tests/`: pruebas. `package.json`: dependencias y empaquetado.
