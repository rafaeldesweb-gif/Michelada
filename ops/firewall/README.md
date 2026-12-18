# Firewall del servidor Michelada

Este procedimiento protege el host Debian que ejecuta Docker Compose. No se ejecuta durante la instalación de la aplicación ni modifica el firewall del equipo de desarrollo.

## Reglas previstas

- Entrada denegada por defecto.
- Salida permitida para actualizaciones, PayPal y servicios necesarios.
- API TCP `8080` permitida únicamente desde la subred Wi‑Fi/LAN indicada.
- MySQL no tiene un puerto publicado por Compose y no debe abrirse.
- SSH solo se permite desde `MICHELADA_SSH_CIDR`; si se administra por otra red, debe declararse explícitamente.
- Los puertos 80/443 permanecen cerrados salvo que exista un proxy HTTPS y se use `MICHELADA_ALLOW_WEB=1`.

## Aplicación controlada

Desde la raíz del proyecto en el servidor:

```bash
sudo ufw status numbered
export MICHELADA_LAN_CIDR=192.168.1.0/24
export MICHELADA_SSH_CIDR=192.168.1.0/24
export MICHELADA_API_PORT=8080
export MICHELADA_SSH_PORT=22
export MICHELADA_ALLOW_WEB=0
MICHELADA_FIREWALL_CONFIRM=YES sudo --preserve-env=MICHELADA_LAN_CIDR,MICHELADA_SSH_CIDR,MICHELADA_API_PORT,MICHELADA_SSH_PORT,MICHELADA_ALLOW_WEB,MICHELADA_FIREWALL_CONFIRM bash ops/firewall/apply-ufw.sh
sudo ufw status verbose
```

Si el script se ejecuta desde una sesión SSH, `MICHELADA_SSH_CIDR` es obligatorio para evitar perder el acceso. Antes de aplicar las reglas, confirma que la subred corresponde a la interfaz de administración y que existe acceso físico o consola de recuperación.

Docker puede instalar reglas propias de iptables. Después de aplicar UFW hay que comprobar desde un equipo fuera de la LAN que el puerto 8080 no sea accesible; si Docker las evade en la distribución utilizada, se debe añadir una política equivalente en `DOCKER-USER`/nftables y volver a probar. No se debe abrir MySQL al host como solución.

El script no elimina reglas existentes. La revisión de reglas previas y la validación desde otra red son obligatorias antes de declarar el servidor protegido.
