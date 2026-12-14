# Mapa de implementación de Michelada

## Entrega 01: shell de producto

Implementado en esta base:

- Arranque con registro express y aceptación de políticas.
- Navegación Material 3: Inicio, Historias, Internet, Mensajes y Perfil.
- Estado visible de la red local 5 GHz.
- Revista con categorías, historias y tarjetas de negocios.
- Planes en USD y entrada de códigos de oficina.
- Mensajería local entre todos los usuarios, negocios, Administración y Superadmin, con bandeja de conversaciones iniciadas, directorio inicial de negocios registrados ordenados alfabéticamente, búsqueda de visitantes por nombre de usuario, QR de contacto personal, entrega diferida, texto, imágenes, notas de voz y solicitudes de llamada condicionadas por el plan activo. Los chats iniciados se conservan tras cerrar sesión y el usuario puede eliminar una conversación de su propia bandeja sin borrar el historial del destinatario. Administración se presenta como `Administración de Michelada`.
- Selector de los perfiles Visitante, Negocio, Administrador y Superadmin.
- La bandeja de mensajes marca los mensajes recibidos sin leer con color de alerta y contador; abrir el hilo los marca como leídos.
- Vistas resumidas de capacidades de Negocio, Oficina y Centro de mando.
- Identidad visual coral, turquesa, lima, dorado y arena.

## Entrega 02: datos y sincronización

Pendiente de conectar con credenciales y contratos reales:

- Room como fuente reactiva offline-first.
- API local para códigos, sesiones, tráfico y caja.
- Supabase para media, historias, muros y conversaciones.
- Autenticación, autorización por rol y sesiones revocables.

## Entrega 03: operaciones reales

- PayPal con webhook y desglose de beneficiario.
- MikroTik o router equivalente para cuotas y bloqueo de tráfico externo.
- Permisos de cámara, micrófono, ubicación y notificaciones en el momento de uso.
- Pruebas en dispositivo Android conectado a una red real de 5 GHz.

La interfaz actual usa datos locales de demostración y no ejecuta cobros, emisiones de códigos ni cambios de red.

## Demo web

`npm run dev` desde la raíz sirve `demo/index.html` desde la misma API en `http://localhost:8080`. La demo es una superficie de trabajo para validar flujos antes de instalar el APK; sus datos pasan por los endpoints de la API local.
