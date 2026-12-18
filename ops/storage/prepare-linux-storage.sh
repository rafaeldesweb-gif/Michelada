#!/usr/bin/env bash
set -Eeuo pipefail

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "Ejecuta este script como root: sudo bash ops/storage/prepare-linux-storage.sh" >&2
  exit 1
fi

storage_root="${MICHELADA_STORAGE_ROOT:-/srv/michelada}"
if [[ "$storage_root" != /* || "$storage_root" == "/" || "$storage_root" == "/var" || "$storage_root" == "/opt" ]]; then
  echo "MICHELADA_STORAGE_ROOT debe ser una ruta absoluta dedicada, no una carpeta raíz del sistema." >&2
  exit 1
fi

app_root="/opt/michelada"
config_root="/etc/michelada"
mysql_root="$storage_root/data/mysql"
uploads_root="$storage_root/data/uploads"
backups_root="$storage_root/backups/mysql"
logs_root="$storage_root/logs"

install -d -m 0755 "$app_root"
install -d -m 0750 -o root -g root "$config_root"
install -d -m 0750 -o 999 -g 999 "$mysql_root"
install -d -m 0750 -o 1000 -g 1000 "$uploads_root"
install -d -m 0750 -o root -g root "$backups_root"
install -d -m 0750 -o 1000 -g 1000 "$logs_root"

cat <<EOF
Almacenamiento preparado:
  Aplicacion:       $app_root
  Configuracion:    $config_root
  MySQL:            $mysql_root
  Archivos subidos: $uploads_root
  Copias MySQL:     $backups_root
  Logs:             $logs_root

No se han creado particiones ni se han eliminado archivos. Para añadir un disco después,
monta el nuevo sistema de archivos en una ruta dedicada y migra los datos antes de cambiar
MICHELADA_STORAGE_ROOT.
EOF

df -h "$storage_root" "$app_root"
