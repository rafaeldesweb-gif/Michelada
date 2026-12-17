# Instrucciones para agentes: Michelada

## Alcance del proyecto

Michelada es una aplicación comunitaria para una red local, con dos partes principales:

- `app/`: aplicación Android nativa en Kotlin y Jetpack Compose.
- `server/`: API Express en Node.js, con almacén en memoria para desarrollo o MySQL para persistencia.
- `demo/`: interfaz web estática servida por la API para probar el producto desde el navegador.
- `database/mysql/`: migraciones para MySQL.
- `database/supabase/`: migraciones independientes para Supabase.
- `docs/`: documentación de despliegue, planificación y credenciales de semilla.

La raíz contiene los comandos npm que delegan en `server/`. No mezclar las migraciones de MySQL con las de Supabase: son destinos distintos.

## Requisitos

- Node.js 20 o superior para la API.
- npm.
- Para Android: Android Studio, JDK 17 y Android SDK 35.
- Para persistencia local: MySQL compatible con las migraciones del proyecto, o Docker Desktop usando `docker-compose.yml`.

## Comandos habituales

Desde la raíz del proyecto:

```powershell
npm install --prefix server
npm run dev
npm test
npm run check
npm run db:seed
```

- `npm run dev` inicia la API con `node --watch` en el puerto `8080` y sirve la demo en `http://localhost:8080`.
- `npm run dev:lan` inicia el mismo servidor escuchando en la red local, detecta la IPv4 privada y muestra la URL LAN; `LAN_IP=192.168.1.50 npm run dev:lan` permite fijar la interfaz cuando hay varias redes.
- `npm test` ejecuta las pruebas integrales de `server/test/`.
- `npm run check` realiza comprobaciones sintácticas de los módulos principales del servidor.
- `npm run db:seed` carga el catálogo de demostración en la base indicada por `MYSQL_URL`. No usarlo contra datos reales sin confirmar el destino.

En el Centro de operaciones, la sección `Configuración comercial` permite editar los planes de Internet, suscripciones y promociones. Cada ficha se muestra como un desplegable: el encabezado muestra solo el nombre visible del plan y la flecha indica si está cerrada (`↓`) o abierta (`↑`). El identificador técnico se conserva internamente para las operaciones de guardado.

Debajo del resumen de red, `Tráfico y consumo de Internet` muestra el ancho asignado, consumo actual, promedios y picos por tramo de 7, 14 o 30 días. La tabla de consumo solo lista usuarios conectados con acceso a Internet; en MySQL usa los registros de `network_traffic` y en la demo local usa lecturas de ejemplo basadas en las asignaciones activas.

También se pueden ejecutar los comandos equivalentes desde `server/`:

```powershell
cd server
npm install
npm test
npm start
```

Antes de declarar un cambio terminado, ejecutar como mínimo `npm test` y `npm run check`. Si el cambio afecta a la demo, comprobar además el flujo visible en el navegador; si afecta a Android, compilar o indicar claramente si el entorno no dispone de SDK/JDK.

## Configuración

Para desarrollo, copiar el ejemplo de entorno del servidor:

```powershell
Copy-Item server\.env.example server\.env
```

La API funciona sin `MYSQL_URL` usando un almacén en memoria aislado. Para persistencia, configurar `MYSQL_URL` y aplicar las migraciones de `database/mysql/` en orden. `SESSION_SECRET` debe tener al menos 43 caracteres en producción.

Variables relevantes:

- `PORT`: puerto de la API; por defecto `8080`.
- `APP_ORIGIN`: origen permitido de la aplicación web.
- `MYSQL_URL`: activa el almacén MySQL; vacío significa memoria.
- `SESSION_SECRET`: secreto de sesiones; no usar el valor de desarrollo en producción.
- `DEMO_ACCESS_ENABLED`: acceso rápido de demostración; solo se considera en entornos que no sean producción.
- `BOOTSTRAP_ADMIN_EMAIL` y `BOOTSTRAP_ADMIN_PASSWORD`: crean un superadmin inicial si ese correo no existe. Eliminarlas después del primer inicio de sesión.
- `PAYPAL_*` y `ROUTER_API_*`: integraciones opcionales; sin credenciales sus operaciones responden `503` deliberadamente.

No guardar secretos en Git. `SUPABASE_SERVICE_ROLE_KEY`, contraseñas de MySQL, PayPal y tokens del router deben permanecer únicamente en el servidor o en el gestor de secretos del despliegue. Nunca incluir una service-role key en Android ni en `demo/`.

## Arquitectura y reglas de cambio

- `server/src/app.mjs` monta Express, middleware y rutas; `router.mjs` contiene los endpoints.
- `store.mjs` es el almacén de memoria y `mysql-store.mjs` la implementación persistente. Si se añade una operación de datos, mantener el contrato de ambas implementaciones.
- `security.mjs` concentra autenticación, sesiones y autorización. Mantener la autorización en el servidor; ocultar un botón en la demo no es una medida de seguridad.
- `catalog.mjs` y `seed.mjs` contienen catálogo y datos de demostración. No usar credenciales de semilla como credenciales de producción.
- La demo consume la API local; no duplicar reglas de negocio importantes solo en JavaScript del navegador.
- Las migraciones SQL son acumulativas. Añadir una migración nueva en vez de editar una migración ya aplicada.
- Mantener compatibilidad con los roles existentes (`VISITOR`, `BUSINESS`, `ADMIN`, `SUPERADMIN`) y comprobar autorización para cada endpoint nuevo.
- Validar entradas en el servidor y conservar las cabeceras de seguridad y CORS existentes.

## Android

Abrir la raíz en Android Studio y ejecutar el módulo `app`. Para compilar desde PowerShell, cuando el wrapper y el SDK estén disponibles:

```powershell
./gradlew assembleDebug -PmicheladaApiBaseUrl=http://IP_DEL_PC:8080/
```

El emulador usa por defecto `http://10.0.2.2:8080/`. Un dispositivo físico debe usar la IP del PC dentro de la red local y tener acceso al puerto `8080`. El permiso HTTP claro solo corresponde a Debug; producción debe usar HTTPS.

## Despliegue

Consultar `docs/DEPLOYMENT.md` antes de desplegar. El flujo Docker es:

```powershell
Copy-Item deploy.env.example deploy.env
# Editar deploy.env y reemplazar todos los valores de ejemplo.
docker compose --env-file deploy.env up -d --build
Invoke-RestMethod http://localhost:8080/api/health
```

No ejecutar `docker compose down -v` salvo que se haya confirmado que se puede borrar permanentemente el volumen de MySQL. Probar PayPal en sandbox y el contrato del router antes de activar producción.

## Verificación y entrega

1. Revisar `git status --short` antes y después para no sobrescribir cambios ajenos.
2. Ejecutar las pruebas y comprobaciones pertinentes.
3. Si se cambia una ruta, rol, esquema o variable de entorno, actualizar la documentación correspondiente.
4. Verificar el resultado real: API con `/api/health`, demo en navegador y, cuando corresponda, APK en emulador/dispositivo.
5. Informar qué se verificó localmente y qué quedó sin verificar en un servicio externo, dispositivo físico o entorno de producción.

