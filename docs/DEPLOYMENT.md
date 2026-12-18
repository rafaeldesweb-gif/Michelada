# Despliegue de Michelada

## 1. API y MySQL en el PC de la red

Requisitos: Docker iniciado y puerto TCP 8080 disponible solo dentro de la red local. En producción define `MICHELADA_API_BIND_ADDRESS` con la IPv4 LAN fija del servidor para que Docker no publique la API en todas las interfaces.

```powershell
Copy-Item deploy.env.example deploy.env
# Edita deploy.env y reemplaza todas las claves de ejemplo.
docker compose --env-file deploy.env up -d --build
Invoke-RestMethod http://localhost:8080/api/health
```

El servicio API se construye con el contexto de la raíz para incluir `demo/` y no depende de un paquete local fuera del contexto. `docker compose config` debe terminar sin errores antes de levantar los servicios. Los archivos subidos se conservan en el volumen `michelada_uploads`; no lo elimines junto con el volumen de MySQL.

El procedimiento del firewall del host está en [ops/firewall/README.md](C:\Users\Rafael\Desktop\Proyectos\Michelada\ops\firewall\README.md). Debe aplicarse con la subred LAN y, si corresponde, la subred administrativa de SSH; no se ejecuta automáticamente porque una CIDR incorrecta puede dejar inaccesible el servidor.

La API usa un pool MySQL limitado y configurable mediante `MICHELADA_MYSQL_POOL_SIZE`, `MICHELADA_MYSQL_QUEUE_LIMIT` y `MICHELADA_MYSQL_CONNECT_TIMEOUT_MS`. Mantén estos valores dentro de la capacidad real de MySQL; aumentar el pool sin dimensionar el servidor puede empeorar la saturación. La migración `027_scalability_indexes.sql` añade índices para búsquedas y consultas de alto volumen. En una base ya existente debe aplicarse como migración acumulativa antes de activar carga masiva; no se deben borrar ni recrear los volúmenes para aplicarla.

## Almacenamiento persistente

`ops/storage/prepare-linux-storage.sh` prepara en Debian las rutas separadas para código, configuración, MySQL, archivos subidos, copias y logs. El Compose conserva los volúmenes Docker existentes por defecto. Después de preparar un disco dedicado y realizar una copia de seguridad verificada, se pueden usar rutas absolutas en `deploy.env`:

```dotenv
MICHELADA_MYSQL_DATA_PATH=/srv/michelada/data/mysql
MICHELADA_UPLOADS_DATA_PATH=/srv/michelada/data/uploads
```

No se deben cambiar esas rutas con contenedores activos ni apuntarlas a carpetas vacías sin migrar antes los datos. La creación de particiones, el montaje persistente y la migración de un volumen Docker requieren una operación específica y una copia de seguridad; la aplicación no particiona automáticamente el disco.

Las migraciones SQL se han comprobado con MySQL 8.4. `npm run db:seed` solo las aplica cuando la base está vacía; si detecta un esquema parcial se detiene para evitar una modificación ambigua. En una base existente, realiza primero una copia de seguridad y aplica únicamente las migraciones pendientes de forma controlada.

En `NODE_ENV=production` la API exige `MICHELADA_SESSION_SECRET` explícito, de al menos 43 caracteres, y la conexión `MYSQL_URL` que Compose genera a partir de `MICHELADA_DB_PASSWORD`. No se inicia accidentalmente con el almacén en memoria. Configura `MICHELADA_APP_ORIGIN` con el origen real de la interfaz; para una exposición fuera de la LAN usa HTTPS mediante un proxy TLS.

La API registra fallos de login y bloqueos por exceso de intentos en `audit_events`. El endpoint `GET /api/admin/security/events` solo está disponible para `SUPERADMIN` y permite consultar el periodo, tipo, página y límite; el centro de operaciones muestra sus indicadores, gráfica diaria y tabla. Este firewall lógico complementa, pero no sustituye, el firewall del sistema operativo: en producción el puerto 8080 debe quedar limitado a la LAN o detrás de un proxy TLS, y el servidor Linux debe aplicar reglas `nftables`/`ufw` con política de denegación por defecto y solo los puertos necesarios.

La primera inicialización crea MySQL y aplica las migraciones de `database/mysql/`. Compose genera una `MYSQL_URL` interna con `allowPublicKeyRetrieval=true` porque MySQL 8.4 usa `caching_sha2_password`; esa opción solo debe usarse dentro de la red privada del Compose. Para conexiones externas se debe configurar TLS y una clave pública confiable. Para cargar la demostración ejecuta `npm run db:seed` con `MYSQL_URL` apuntando a la base; el seed limpia los datos operativos y crea 2 visitantes, 8 negocios con sus cuentas, una cuenta de Administración y el superadmin Adarvel, además de medios, ubicaciones, historias, contenido, categorías, planes y valoraciones. La variante compacta guardada para pruebas también puede ejecutarse con `npm run db:seeds2`. Las credenciales están documentadas en [SEED-CREDENTIALS.md](C:\Users\Rafael\Desktop\Michelada\docs\SEED-CREDENTIALS.md). El Superadmin de despliegue también puede crearse con `BOOTSTRAP_ADMIN_EMAIL` y `BOOTSTRAP_ADMIN_PASSWORD`. Tras iniciar sesión por primera vez, elimina esas variables de `deploy.env` y reinicia el servicio API.

```powershell
docker compose --env-file deploy.env up -d --force-recreate api
docker compose logs -f api
```

Para detenerlo sin borrar datos:

```powershell
docker compose --env-file deploy.env down
```

No uses `docker compose down -v` salvo que quieras eliminar permanentemente el volumen MySQL.

## 2. Supabase

Ejecuta `database/supabase/001_michelada.sql` en el SQL Editor del proyecto Supabase. Mantén la service-role key únicamente en el servidor; nunca la pongas en la app Android.

## 3. PayPal y router

Primero usa las credenciales sandbox de PayPal y prueba orden, captura y webhook. Solo después cambia `PAYPAL_BASE_URL` a producción. El router debe exponer el contrato REST usado por `server/src/router.mjs`; si no se configura, los endpoints administrativos responden `503` deliberadamente.

La integración actual de PayPal crea y captura órdenes y verifica la firma del webhook, pero todavía no convierte automáticamente una captura en una activación, venta conciliada o entrega del servicio. No habilites credenciales PayPal de producción hasta completar y probar ese flujo de liquidación. La ficha de router guarda la programación en Michelada; aplicar SSID, canal, horario o suspensión en hardware requiere probar el conector real.

## 4. APK Android

Abre la raíz del proyecto en Android Studio, instala Android SDK 35 y JDK 17, sincroniza Gradle y ejecuta `Build > Build Bundle(s) / APK(s) > Build APK(s)`:

```powershell
# Debug para emulador o red local:
./gradlew assembleDebug -PmicheladaApiBaseUrl=http://IP_DEL_PC:8080/

# Release: exige una URL HTTPS y después debe firmarse con el keystore de distribución.
./gradlew assembleRelease -PmicheladaApiBaseUrl=https://api.tu-dominio.com/
```

Instala el APK Debug generado en `app/build/outputs/apk/debug/app-debug.apk` en un dispositivo conectado a la misma Wi-Fi 5 GHz. Verifica desde el dispositivo `/api/health`, registro, login, feed y canje antes de repartir el APK. El APK Release local queda sin firmar; configura el keystore fuera del repositorio y firma el artefacto antes de distribuirlo.
