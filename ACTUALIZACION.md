# Nucleus 0.9.8 — Passive Glass

La cápsula compacta conserva su tamaño, sus actividades y animaciones. Tras 1.2 segundos con el cursor lejos de la cápsula, el fondo baja a una opacidad de 34%. Los controles se atenúan ligeramente y la música permanece más visible. Al acercarse a 32 píxeles de la cápsula recupera el contraste; el panel completo y los accesos rápidos mantienen su apariencia.

Ajustes → Comportamiento de la isla → Transparencia cuando no interactúas. Activado por defecto y guardado en el perfil. No es desenfoque nativo del contenido de Windows; es composición alfa en la ventana transparente.

## Actualizar
Cierra Nucleus, respalda su perfil en APPDATA y extrae el actualizador. Ejecuta Actualizar-Nucleus.bat y selecciona la carpeta fuente que contiene package.json y src. Prueba con Abrir-Nucleus.bat. Después cierra y ejecuta Construir-Instalador.bat. Instala Nucleus Setup 0.9.8.exe desde dist. No se cambia el perfil ni los conectores. La beta independiente no se debe actualizar con este BAT.

## Prueba
Aleja el cursor, espera unos 2 segundos y acércalo sin entrar. Prueba con música activa, abre acceso rápido y panel completo, y desactiva la transparencia en Ajustes para recuperar el aspecto anterior.

