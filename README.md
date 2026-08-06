# Panel VPN

Panel web Node.js para administrar VPN disponibles, programadas, operativas y suspendidas. Está pensado para publicarse detrás de Nginx y usar MariaDB/MySQL.

El panel admite VPN normales, asignadas por un rango inclusivo de fechas, y VPN permanentes, que se habilitan o deshabilitan sin período.

## Inicio rápido

1. Copia `.env.example` a `.env` y completa las credenciales de una base de datos MariaDB vacía.
2. Instala dependencias: `npm install`.
3. Crea las tablas: `npm run db:migrate`.
4. Crea el primer administrador: `npm run admin:create -- admin "Administrador principal"`.
5. Inicia el panel: `npm run dev`.

El comando de creación muestra una contraseña aleatoria una sola vez. Para recuperar un acceso desde la consola del servidor: `npm run password:reset -- <usuario>`.

Hay una configuración inicial de proxy disponible en `deploy/nginx.conf.example`. Para una publicación HTTPS, configure el certificado en Nginx y establezca `NODE_ENV=production` y `TRUST_PROXY=1` en `.env`.

## Seguridad y operación

- Las sesiones expiran cada hora y pueden extenderse una hora más desde el panel.
- Tres intentos fallidos inhabilitan la cuenta; un administrador puede restablecerla desde Usuarios o un operador de infraestructura puede usar el comando de restablecimiento.
- En producción configure `NODE_ENV=production`, `TRUST_PROXY=1` y sirva la aplicación únicamente detrás de Nginx con HTTPS.
- El bot de Telegram está diseñado como fase posterior; no se conecta ni se habilita en esta primera versión.

## Pruebas

Ejecute `npm test` para comprobar las reglas de estados dinámicos.
