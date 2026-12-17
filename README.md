# Michelada

Primera base de la app Android nativa para la revista comunitaria y red local de Michelada.

## Estado actual

Esta entrega contiene el shell visual de la app en Jetpack Compose Material 3:

- Revista local con negocios, categorías e historias.
- Planes de internet en USD y canje de códigos.
- Mensajería local y estado de red 5 GHz.
- Perfil con selector de los cuatro roles previstos.
- Panel inicial para Administrador de Oficina y Superadmin.
- API local con registro, login, sesiones revocables, feed, mensajes, códigos y permisos por rol.
- Caché Room + DataStore + sincronización periódica desde Android.
- Tema visual caribeño con coral, turquesa, lima y arena.

La interfaz puede entrar en modo local sin servidor. Si la API está disponible, el primer arranque registra/inicia sesión y la app sincroniza el feed en Room. No se incluyen credenciales de Supabase, MySQL, PayPal ni MikroTik.

## API local

La mensajería web conecta a todos los usuarios registrados de la red —visitantes, negocios, Administración y Superadmin— mediante texto, imágenes y notas de voz. La bandeja muestra las conversaciones iniciadas; al enfocar la búsqueda se muestran primero todos los negocios registrados, conectados o no, en orden alfabético. Al escribir, la búsqueda incluye también visitantes por nombre de usuario. Cada cuenta recibe al registrarse un código QR de contacto personal que se muestra en su perfil. Los mensajes quedan almacenados para que el destinatario los vea al volver a conectarse, y los chats iniciados se conservan aunque el usuario cierre sesión hasta que los elimine. Para visitantes y negocios, los perfiles administrativos se muestran como `Administración de Michelada`; Administración ve los nombres reales de sus interlocutores y puede abrir los hilos recibidos de cada usuario. Las llamadas de audio y vídeo solo se habilitan cuando el plan activo incluye la relación correspondiente: entre negocios con `allowsBusinessCalls`, o entre un negocio y un visitante con `allowsUserCalls`. Las solicitudes de llamada quedan registradas en el hilo para coordinar la comunicación; la llamada bidireccional de voz o vídeo requiere añadir señalización WebRTC antes de producción.

La bandeja de mensajes marca los mensajes recibidos sin leer con color de alerta y contador; abrir el hilo los marca como leídos.

## Ver la demostración

Desde la raíz del proyecto:

```powershell
npm run dev
```

Después abre `http://localhost:8080`. La demo web usa la misma API, muestra la revista, historias, planes, registro/login y navegación de mensajes/perfil. Puedes pulsar `Explorar sin cuenta` para revisar la interfaz inmediatamente.

Para probar desde otro dispositivo de la misma red Wi-Fi:

```powershell
npm run dev:lan
```

El comando detecta una IPv4 privada, escucha en todas las interfaces y muestra la URL LAN que debes abrir en el navegador o usar como base de la app Android. Si el equipo tiene varias redes, puedes fijarla antes de iniciar:

```powershell
$env:LAN_IP = '192.168.1.50'
npm run dev:lan
```

El puerto continúa siendo `PORT` o `8080` por defecto.

El panel `Acceso de demostración` permite entrar con un botón como Visitante, Negocio, Administrador o Superadmin. Solo existe fuera de producción (`DEMO_ACCESS_ENABLED=false` lo desactiva) y no concede privilegios en un despliegue productivo.

En el Centro de operaciones, Superadmin puede abrir la sección `Configuración comercial` para editar planes de Internet, planes de suscripción y promociones. Las fichas son desplegables y muestran solo el nombre visible del plan, sin repetir su identificador técnico. La flecha apunta hacia abajo cuando están cerradas y hacia arriba al abrirse junto con los campos de edición.

El mismo Centro incluye `Tráfico y consumo de Internet`, con gráficas lineales para ancho asignado, consumo actual, promedios y picos en tramos de 7, 14 o 30 días, además de una tabla por usuario conectado con acceso a Internet. Con MySQL, los datos se calculan desde `network_traffic`; la demo local muestra lecturas representativas de las asignaciones activas.

El Centro de operaciones también ofrece a Superadmin `Categorías del catálogo`: permite crear, renombrar y eliminar categorías funcionales, que pasan a ser los filtros de la revista y del directorio. No se puede eliminar una categoría que tenga negocios o productos asignados. Los negocios seleccionan la categoría de cada foto del catálogo y de cada producto del menú; en MySQL esa relación se guarda con la migración `022_business_item_categories.sql`.

También incluye `Manejo y programación del router`, donde Administración puede habilitar o pausar la antena, definir su SSID, modo, canal, días, horario y zona horaria. La programación se guarda en el servidor (`router_settings` en MySQL, migración `018_router_settings.sql`); la comprobación física solo funciona al configurar el conector seguro del router.

```powershell
cd server
npm install
npm test
npm start
```

Sin `MYSQL_URL`, la API usa un almacén aislado en memoria para desarrollo. Para persistencia real, ejecuta `database/mysql/001_michelada.sql`, copia `server/.env.example` a `server/.env` y configura `MYSQL_URL` junto con una `SESSION_SECRET` segura. La app Android apunta por defecto al emulador en `http://10.0.2.2:8080/`; en un dispositivo físico se debe sustituir `BuildConfig.API_BASE_URL` por la IP del PC dentro de la red local.

PayPal y el router tienen conectores server-side y responden `503` si faltan sus credenciales. No se debe habilitar producción hasta probar webhooks, liquidación dividida, límites de cuota y el router real.

El despliegue reproducible del backend está en [DEPLOYMENT.md](C:\Users\Rafael\Desktop\Michelada\docs\DEPLOYMENT.md) e incluye Docker Compose para MySQL + API.

Las migraciones Supabase y MySQL son independientes: aplica `database/supabase/001_michelada.sql` en el proyecto Supabase y el SQL MySQL en el PC/servidor operativo correspondiente.

## Abrir en Android Studio

1. Abrir esta carpeta como proyecto Gradle.
2. Esperar la sincronización de dependencias.
3. Ejecutar el módulo `app` en un emulador o dispositivo Android.

También puedes compilar sin Android Studio con `./gradlew assembleDebug -PmicheladaApiBaseUrl=http://IP_DEL_PC:8080/`. Para Release usa `./gradlew assembleRelease -PmicheladaApiBaseUrl=https://api.tu-dominio.com/`; el script rechaza HTTP en esa variante. El permiso HTTP solo se incluye en Debug; el Release local debe firmarse con un keystore externo antes de distribuirlo.

Para un dispositivo físico, compila con `-PmicheladaApiBaseUrl=http://IP_DEL_PC:8080/` y permite el puerto 8080 únicamente dentro de la red local.
