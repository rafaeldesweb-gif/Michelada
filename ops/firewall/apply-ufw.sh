#!/usr/bin/env bash
set -Eeuo pipefail

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "Ejecuta este script como root: sudo bash ops/firewall/apply-ufw.sh" >&2
  exit 1
fi

command -v ufw >/dev/null 2>&1 || { echo "UFW no está instalado. Instálalo desde los repositorios de Debian y vuelve a intentarlo." >&2; exit 1; }

lan_cidr="${MICHELADA_LAN_CIDR:-}"
ssh_cidr="${MICHELADA_SSH_CIDR:-}"
api_port="${MICHELADA_API_PORT:-8080}"
ssh_port="${MICHELADA_SSH_PORT:-22}"
allow_web="${MICHELADA_ALLOW_WEB:-0}"

is_valid_port() { [[ "$1" =~ ^[0-9]+$ ]] && (( 1 <= 10#$1 && 10#$1 <= 65535 )); }
is_valid_cidr() {
  [[ "$1" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}/([0-9]|[12][0-9]|3[0-2])$ ]] || return 1
  local address="${1%/*}" octet
  IFS=. read -r -a octets <<< "$address"
  for octet in "${octets[@]}"; do (( 0 <= 10#$octet && 10#$octet <= 255 )) || return 1; done
}

if [[ -z "$lan_cidr" ]] || ! is_valid_cidr "$lan_cidr"; then
  echo "MICHELADA_LAN_CIDR debe indicar la LAN, por ejemplo 192.168.1.0/24." >&2
  exit 1
fi
if [[ -n "$ssh_cidr" ]] && ! is_valid_cidr "$ssh_cidr"; then
  echo "MICHELADA_SSH_CIDR no tiene un formato CIDR válido." >&2
  exit 1
fi
if ! is_valid_port "$api_port" || ! is_valid_port "$ssh_port"; then
  echo "MICHELADA_API_PORT y MICHELADA_SSH_PORT deben ser puertos válidos." >&2
  exit 1
fi
if [[ "$allow_web" != "0" && "$allow_web" != "1" ]]; then
  echo "MICHELADA_ALLOW_WEB solo puede ser 0 o 1." >&2
  exit 1
fi
if [[ -n "${SSH_CONNECTION:-}" && -z "$ssh_cidr" ]]; then
  echo "No se aplicará el firewall desde SSH sin MICHELADA_SSH_CIDR; evita bloquear tu sesión." >&2
  exit 1
fi

cat <<EOF
Se aplicará UFW con estas reglas:
  - Entrada: denegada por defecto.
  - Salida: permitida.
  - API TCP ${api_port}: solo desde ${lan_cidr}.
  - SSH TCP ${ssh_port}: ${ssh_cidr:-cerrado por este script}.
  - Web TCP 80/443: $( [[ "$allow_web" == "1" ]] && echo "permitida para un proxy HTTPS" || echo "cerrada" ).

No se eliminan reglas existentes. Revisa las reglas actuales con 'ufw status numbered'.
EOF

if [[ "${MICHELADA_FIREWALL_CONFIRM:-}" != "YES" ]]; then
  echo "Abortado por seguridad. Repite con MICHELADA_FIREWALL_CONFIRM=YES si la revisión es correcta." >&2
  exit 2
fi

ufw default deny incoming
ufw default allow outgoing
ufw allow from "$lan_cidr" to any port "$api_port" proto tcp comment 'Michelada API LAN'

if [[ -n "$ssh_cidr" ]]; then
  ufw limit from "$ssh_cidr" to any port "$ssh_port" proto tcp comment 'SSH administracion'
fi

if [[ "$allow_web" == "1" ]]; then
  ufw allow 80/tcp comment 'Proxy HTTP para redireccion TLS'
  ufw allow 443/tcp comment 'Proxy HTTPS'
fi

ufw --force enable
ufw status verbose
