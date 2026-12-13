# Cuentas de datos de demostración

El catálogo de demostración contiene 200 negocios en 10 categorías, 200 administradores vinculados uno a uno con esos negocios, tres visitantes, cinco perfiles de negocio vinculados a cada plan y el superadmin `Adarvel`.

## Visitantes

| Cuenta | Correo | Contraseña |
|---|---|---|
| Visitante 1 | `ana@michelada.local` | `Usuario123!` |
| Visitante 2 | `bruno@michelada.local` | `Usuario456!` |
| Visitante 3 | `carla@michelada.local` | `Usuario789!` |
| Negocio Básico | `demo.negocio.basico@michelada.local` | `NegocioBasico2026!` |
| Negocio Impulso | `demo.negocio.impulso@michelada.local` | `NegocioImpulso2026!` |
| Negocio Bisness | `demo.negocio.bisness@michelada.local` | `NegocioBisness2026!` |
| Negocio VIP | `demo.negocio.vip@michelada.local` | `NegocioVip2026!` |
| Negocio Elite | `demo.negocio.elite@michelada.local` | `NegocioElite2026!` |
| Superadmin Adarvel | `adarvel@michelada.local` | `Adarvel2026!` |

Los administradores siguen el patrón `admin.<categoria>.<numero>@michelada.local` y todos usan `AdminMichelada2026!`. Por ejemplo, el administrador de `Carreta La Brasa 01` es `admin.hamburguesas-callejeras.01@michelada.local`.

## Carga en MySQL

Con las migraciones MySQL aplicadas y `MYSQL_URL` definido:

```powershell
npm run db:seed
```

El seed es repetible y actualiza únicamente las cuentas y registros de demostración con sus identificadores deterministas. Estas contraseñas son solo para desarrollo; deben cambiarse o eliminarse antes de exponer la instalación.
