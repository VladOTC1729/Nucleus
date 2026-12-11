# Arquitectura de Nucleus 0.9.8

La aplicación utiliza Electron y JavaScript sin un framework de interfaz. Este mapa describe los archivos actuales; no cambia su orden de carga ni sus interfaces.

## Estructura

```text
Nucleus/
├── src/
│   ├── main.js               # Proceso principal de Electron y comunicación IPC
│   ├── preload.js            # API limitada expuesta a la interfaz
│   ├── index.html            # Estructura de la isla y el panel
│   ├── renderer.js           # Estado, vistas, eventos y animaciones
│   ├── model.js              # Funciones de modelo y valores por defecto
│   ├── island-state.js       # Estados de expansión de la isla
│   ├── unified.js            # Isla unificada y accesos rápidos
│   ├── unified-start.js      # Eventos y arranque de los controles
│   ├── calendar-ui.js       # Interfaz de calendarios
│   ├── compose-ui.js        # Creación de actividades
│   ├── calendars.js          # Fuentes de calendario
│   ├── calendar-bridge.js    # Conector de Apps Script
│   ├── google.js             # Integración autorizada con Google
│   ├── music-ui.js           # Interfaz multimedia
│   ├── cover-art.js          # Portadas locales
│   ├── media.js / media.ps1  # Puente multimedia de Windows
│   ├── volume.js / volume.ps1 # Volumen de Windows
│   ├── agent-status.js       # Lectura de estados de agentes
│   ├── connectors/           # Hooks y consultas de IA
│   └── *.css                # Estilos y animaciones
├── apps-script/              # Conector de calendario de Google
├── scripts/                  # Herramientas y diagnósticos
├── tests/                    # Pruebas automatizadas de Node.js
├── docs/                     # Documentación técnica
└── package.json              # Dependencias, versión y compilación
```

## Flujo de ejecución

1. `main.js` inicializa Electron, la ventana y los servicios nativos.
2. `preload.js` expone las operaciones permitidas mediante IPC.
3. `index.html` carga los estilos y scripts en el orden declarado.
4. `renderer.js` y los módulos de interfaz mantienen el estado y actualizan la isla.
5. Los puentes nativos gestionan música, volumen y conexiones externas.

## Convenciones de código

- JavaScript y Google Apps Script: cuatro espacios, una instrucción por línea cuando sea posible, nombres existentes y punto y coma.
- CSS: dos espacios, una propiedad por línea y una separación entre reglas.
- HTML: cuatro espacios para estructuras de bloque. Se conserva el texto de elementos en línea y el contenido literal de plantillas.
- Mantener el orden de scripts, reglas CSS y nombres de IPC. Cambios funcionales deben hacerse en commits separados.
- Los scripts nativos PowerShell y BAT conservan su formato y comportamiento hasta poder verificarlos en Windows.

## Verificación

Ejecutar `npm test` antes de publicar. Para comprobar el diseño sin Windows, abrir `Nucleus-Demo.html`. La prueba nativa de Windows sigue siendo necesaria para multimedia, notificaciones, instalador y conectores.
