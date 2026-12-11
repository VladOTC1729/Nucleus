# Nucleus · Tu espacio personal

**Asistente de escritorio para Windows — v0.9.8 beta (Passive Glass).**

Nucleus reúne tareas, calendarios, hábitos, concentración, música y monitorización de agentes de IA en una isla dinámica animada. Se expande al acercar el cursor y ofrece controles rápidos cuando hay actividades en ejecución. La cápsula puede atenuarse cuando no interactúas con ella.

## Funciones

- Resumen de actividades y tareas locales.
- Calendarios múltiples, suscripciones ICS y conexiones autorizadas con Google Calendar y Google Tasks.
- Seguimiento de hábitos y temporizador Pomodoro.
- Controles multimedia de Windows, volumen general y portadas locales alternativas.
- Monitor local de Claude Code, Codex y otros agentes mediante conectores.
- Personaje animado: mirada, reposo, sueño ligero, celebración y modo musical.

## Probar sin instalar

Descarga `Nucleus-Demo.html` y ábrelo en Chrome o Edge. Es una demostración con datos simulados; no controla el sistema ni conecta tus cuentas.

## Ejecutar desde el código fuente (Windows)

Requiere Windows 10/11 compatible, Node.js LTS y conexión a internet para instalar dependencias. En la carpeta que contiene `package.json`, ejecuta `Abrir-Nucleus.bat` o:

```cmd
npm.cmd install
npm.cmd start
```

## Compilar un instalador

Cierra Nucleus. Ejecuta `Construir-Instalador.bat` o `npm.cmd run build:win` después de instalar las dependencias. El resultado se genera en `dist/`. El instalador todavía no está firmado digitalmente. No desactives las protecciones del sistema para ejecutarlo.

## Arquitectura y desarrollo

Consulta [la estructura del código y las convenciones de estilo](docs/ARQUITECTURA.md) para localizar cada módulo.

## Pruebas

```cmd
npm.cmd test
```

Las funciones nativas de Windows, la compatibilidad de los reproductores y las conexiones reales con cuentas requieren validación en Windows. Algunos controles dependen de las capacidades expuestas por cada proveedor. Los porcentajes de agentes solo aparecen cuando se reciben datos compatibles.

## Conexiones y privacidad

Consulta [la guía de conexiones](README-v0.9.7.md) y [los cambios de la versión actual](README-v0.9.8.md). No publiques credenciales OAuth, tokens, enlaces privados de calendario, datos de APPDATA, registros de agentes ni archivos personales. Cada usuario configura sus propias cuentas.

## Comentarios y errores

Indica la versión de Nucleus, versión de Windows, pasos para reproducir el problema y comportamiento esperado. No adjuntes contraseñas, tokens ni información personal.

## Licencia

Pendiente de decisión por el titular del proyecto. Este repositorio no concede por sí mismo una licencia de código abierto.
