# Despliegue de Michelada

## 1. API y MySQL en el PC de la red

Requisitos: Docker Desktop iniciado y puerto TCP 8080 disponible solo dentro de la red local.

```powershell
Copy-Item deploy.env.example deploy.env
# Edita deploy.env y reemplaza todas las claves de ejemplo.
docker compose --env-file deploy.env up -d --build
Invoke-RestMethod http://localhost:8080/api/health
```

La primera inicialización crea MySQL y aplica las migraciones de `database/mysql/`. Para cargar la demostración ejecuta `npm run db:seed` con `MYSQL_URL` apuntando a la base; el seed limpia los datos operativos y crea 2 visitantes, 8 negocios con sus cuentas, una cuenta de Administración y el superadmin Adarvel, además de medios, ubicaciones, historias, contenido, categorías, planes y valoraciones. La variante compacta guardada para pruebas también puede ejecutarse con `npm run db:seeds2`. Las credenciales están documentadas en [SEED-CREDENTIALS.md](C:\Users\Rafael\Desktop\Michelada\docs\SEED-CREDENTIALS.md). El Superadmin de despliegue también puede crearse con `BOOTSTRAP_ADMIN_EMAIL` y `BOOTSTRAP_ADMIN_PASSWORD`. Tras iniciar sesión por primera vez, elimina esas variables de `deploy.env` y reinicia el servicio API.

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

## 4. APK Android

Abre la raíz del proyecto en Android Studio, instala Android SDK 35 y JDK 17, sincroniza Gradle y ejecuta `Build > Build Bundle(s) / APK(s) > Build APK(s)`:

```powershell
# Si Android Studio ha generado el wrapper local:
./gradlew assembleDebug -PmicheladaApiBaseUrl=http://IP_DEL_PC:8080/
```

Instala el APK generado en `app/build/outputs/apk/debug/app-debug.apk` en un dispositivo conectado a la misma Wi-Fi 5 GHz. Verifica desde el dispositivo `/api/health`, registro, login, feed y canje antes de repartir el APK.
