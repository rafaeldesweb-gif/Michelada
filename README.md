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

## Ver la demostración

Desde la raíz del proyecto:

```powershell
npm run dev
```

Después abre `http://localhost:8080`. La demo web usa la misma API, muestra la revista, historias, planes, registro/login y navegación de mensajes/perfil. Puedes pulsar `Explorar sin cuenta` para revisar la interfaz inmediatamente.

El panel `Acceso de demostración` permite entrar con un botón como Visitante, Negocio, Administrador o Superadmin. Solo existe fuera de producción (`DEMO_ACCESS_ENABLED=false` lo desactiva) y no concede privilegios en un despliegue productivo.

En el Centro de operaciones, Superadmin puede abrir la sección `Configuración comercial` para editar planes de Internet, planes de suscripción y promociones. Las fichas son desplegables y muestran solo el nombre visible del plan, sin repetir su identificador técnico. La flecha apunta hacia abajo cuando están cerradas y hacia arriba al abrirse junto con los campos de edición.

El mismo Centro incluye `Tráfico y consumo de Internet`, con gráficas lineales para ancho asignado, consumo actual, promedios y picos en tramos de 7, 14 o 30 días, además de una tabla por usuario conectado con acceso a Internet. Con MySQL, los datos se calculan desde `network_traffic`; la demo local muestra lecturas representativas de las asignaciones activas.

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

También puedes compilar sin Android Studio con `./gradlew assembleDebug -PmicheladaApiBaseUrl=http://IP_DEL_PC:8080/`. El permiso HTTP solo se incluye en Debug; para producción usa una URL HTTPS.

El entorno donde se generó esta base no tenía Java ni Android SDK, por lo que el APK no fue compilado localmente.

Para un dispositivo físico, compila con `-PmicheladaApiBaseUrl=http://IP_DEL_PC:8080/` y permite el puerto 8080 únicamente dentro de la red local.
