# Almacenamiento Linux de Michelada

La aplicación separa el código de los datos persistentes. En Debian se prepara esta estructura:

```text
/opt/michelada                 código y despliegue
/etc/michelada                 configuración protegida
/srv/michelada/data/mysql      datos de MySQL
/srv/michelada/data/uploads    fotos, vídeos y archivos subidos
/srv/michelada/backups/mysql   copias de seguridad de MySQL
/srv/michelada/logs            logs locales de operaciones
```

Preparación:

```bash
cd /ruta/Michelada
sudo bash ops/storage/prepare-linux-storage.sh
```

Para preparar una ruta de otro disco montado:

```bash
sudo MICHELADA_STORAGE_ROOT=/mnt/datos-michelada bash ops/storage/prepare-linux-storage.sh
```

No se deben crear particiones automáticamente desde la aplicación. La partición, el sistema de archivos, el montaje persistente en `/etc/fstab` y la migración de datos requieren una revisión del disco y una copia de seguridad. El script solo crea carpetas dentro de una ruta dedicada y asigna permisos para los contenedores: UID `999` para MySQL y UID `1000` para el contenedor Node.
