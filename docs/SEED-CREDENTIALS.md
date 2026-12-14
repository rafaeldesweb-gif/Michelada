# Cuentas de datos de demostración

El catálogo de demostración contiene 8 negocios distribuidos entre las categorías activas, dos visitantes, una cuenta de Administración y el superadmin `Adarvel`. Hay un negocio Básico, uno Impulso y dos negocios de cada plan Business, VIP y Elite: uno con catálogo y otro con menú.

## Visitantes

| Cuenta | Correo | Contraseña |
|---|---|---|
| Visitante 1 | `ana@michelada.local` | `Usuario123!` |
| Visitante 2 | `bruno@michelada.local` | `Usuario456!` |

## Negocios

| Plan y modalidad | Cuenta | Correo | Contraseña |
|---|---|---|---|
| Básico · catálogo | La Brasa Caribe | `demo.negocio.basico@michelada.local` | `NegocioBasico2026!` |
| Impulso · catálogo | Barra Ola Azul | `demo.negocio.impulso@michelada.local` | `NegocioImpulso2026!` |
| Business · menú | Sazón del Patio | `demo.negocio.bisness@michelada.local` | `NegocioBisness2026!` |
| Business · catálogo | Café Amanecer | `demo.negocio.business.catalogo@michelada.local` | `NegocioBusinessCatalogo2026!` |
| VIP · menú | Marea Alta | `demo.negocio.vip@michelada.local` | `NegocioVip2026!` |
| VIP · catálogo | Boutique Costa Viva | `demo.negocio.vip.catalogo@michelada.local` | `NegocioVipCatalogo2026!` |
| Elite · menú | Mercadito La Canasta | `demo.negocio.elite@michelada.local` | `NegocioElite2026!` |
| Elite · catálogo | Centro Fuerza | `demo.negocio.elite.catalogo@michelada.local` | `NegocioEliteCatalogo2026!` |

## Administración

| Cuenta | Correo | Contraseña |
|---|---|---|
| Administración de Michelada | `admin@michelada.local` | `AdminMichelada2026!` |
| Superadmin Adarvel | `adarvel@michelada.local` | `Adarvel2026!` |

Los negocios tienen avatar, fotos remotas gratuitas, una historia vigente, categoría, datos de contacto y calificaciones generadas para los dos visitantes. Las categorías Peluquerías y Hoteles quedan disponibles en el directorio, pero sin negocio asignado en esta semilla.

## Carga en MySQL

Con las migraciones MySQL aplicadas y `MYSQL_URL` definido puedes ejecutar la semilla normal:

```powershell
npm run db:seed
```

El seed borra los datos operativos del catálogo —usuarios, negocios, mensajes, historias, contenido, valoraciones y ventas— y conserva la configuración de planes, red y oficina. Estas contraseñas son solo para desarrollo; deben cambiarse o eliminarse antes de exponer la instalación.

La misma configuración compacta queda guardada de forma independiente como segunda semilla de pruebas:

```powershell
npm run db:seeds2
```

`db:seed` usa `server/src/seed.mjs`; `db:seeds2` usa la copia congelada `server/src/seed2.mjs` y `server/src/catalog-seeds2.mjs`. Ambas limpian los datos operativos antes de cargar su configuración, así que no deben ejecutarse contra una base con datos reales sin confirmarlo.
