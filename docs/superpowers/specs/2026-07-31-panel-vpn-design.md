# Diseño: panel administrativo de VPN

## Objetivo

Crear una aplicación web sencilla para controlar la disponibilidad, asignación y deshabilitación manual de VPN. Debe poder utilizarse desde varios equipos a través de Nginx, conservar una auditoría confiable y, en una fase posterior, exponer las mismas operaciones mediante un bot de Telegram autorizado.

## Alcance por fases

### Fase 1: panel web y API interna

- Inicio de sesión y roles `administrador` y `operativo`.
- Catálogo de VPN con nombre y descripción.
- Asignar y deshabilitar VPN.
- Dashboard y filtros por estado.
- Historial de asignaciones, deshabilitaciones, cambios administrativos e inicios de sesión.
- Gestión de VPN, usuarios y restablecimiento de contraseñas por administradores.

### Fase 2: bot de Telegram

- Un único bot para el sistema.
- Vinculación de una cuenta de Telegram a un usuario mediante código de un solo uso.
- Consulta de estados, asignación y deshabilitación con permisos equivalentes a los del panel.
- Auditoría compartida con el panel web.

## Arquitectura

Un único servicio Node.js con Express renderizará vistas EJS y contendrá la lógica de dominio, autenticación, API interna y, posteriormente, el módulo del bot. MariaDB (compatible con MySQL) almacenará datos operativos y de auditoría. Nginx publicará el servicio y terminará HTTPS.

La interfaz usará HTML renderizado en servidor, CSS responsivo y JavaScript mínimo. No se usará React ni se separará un frontend independiente.

Aunque se despliegue como un solo servicio, el código separará claramente frontend y backend. El backend se organizará por funcionalidades (autenticación, usuarios, VPN, asignaciones, historial y bot) y, dentro de cada una, por rutas/controladores, servicios de dominio, validaciones y persistencia. El frontend tendrá sus propias vistas, estilos y scripts, con módulos de interfaz separados del código de negocio. Las reglas críticas nunca vivirán únicamente en el navegador.

```
Navegadores ──HTTPS──> Nginx ──> Express + EJS + lógica de negocio ──> MariaDB
                                              │
                                              └──> Bot de Telegram (fase 2)
```

El servidor usará la hora local de su equipo; el despliegue previsto será `America/Caracas`. Las fechas se tratarán de forma consistente como fechas locales del servidor para evitar desajustes en el cálculo de estados.

## Modelo de dominio

### VPN

- `id`
- `nombre` (único)
- `descripcion` (opcional)
- fechas de creación y actualización

### Asignación

- `id`, `vpn_id`
- `inicio_programado`, `fin_programado`
- `detalle` (opcional)
- `asignada_por_usuario_id`, `asignada_en`
- `deshabilitada_por_usuario_id`, `deshabilitada_en`, `detalle_deshabilitacion`
- datos de actualización administrativa y marcas de tiempo

Una asignación está abierta mientras `deshabilitada_en` sea nulo. Una VPN puede tener como máximo una asignación abierta; por ello no puede reasignarse aunque su próxima asignación comience después de que termine otra. Primero debe ser deshabilitada.

### Usuario

- `id`, nombre visible, nombre de usuario único y hash de contraseña
- rol: `administrador` u `operativo`
- estado activo
- identificador de Telegram y código temporal de vinculación (fase 2)

### Auditoría

Registro inmutable de: asignación, deshabilitación, edición administrativa de asignación, creación/edición de VPN, acciones de usuarios relevantes e inicio de sesión. Cada evento guarda actor, fecha/hora, entidad afectada y una descripción estructurada de los cambios.

## Estados de VPN

Los estados son calculados, no editables manualmente:

| Condición | Estado |
| --- | --- |
| No tiene asignación abierta | Deshabilitada / disponible |
| La asignación abierta comienza en el futuro | Programada |
| La hora actual está entre inicio y fin | Operativa |
| La asignación abierta ya superó su fin | Suspendida |

El paso del tiempo cambia el estado mostrado sin modificar filas ni generar eventos de auditoría. La auditoría se genera al asignar, editar administrativamente o deshabilitar.

## Roles y permisos

| Acción | Operativo | Administrador |
| --- | --- | --- |
| Ver dashboard, disponibilidad, filtros e historial | Sí | Sí |
| Asignar y deshabilitar VPN | Sí | Sí |
| Crear o editar VPN | No | Sí |
| Editar fechas o detalle de asignación existente | No | Sí |
| Crear, activar, desactivar usuarios y restablecer contraseñas | No | Sí |

No hay restricción entre quien asigna y quien deshabilita: pueden ser usuarios distintos, y ambos actores quedarán registrados.

## Pantallas

1. Inicio de sesión.
2. Dashboard: contadores por estado y listados de atención prioritaria (programadas próximas y suspendidas).
3. VPN: búsqueda por nombre y filtros por estado; acceso a detalle, asignar o deshabilitar según corresponda.
4. Formulario de asignación: inicio, fin, detalle y confirmación. Valida que fin sea posterior a inicio y que no haya asignación abierta.
5. Formulario de deshabilitación: nota opcional y confirmación de cierre.
6. Historial: filtros por VPN, usuario, tipo de evento y rango de fechas.
7. Administración: catálogo de VPN y usuarios, restablecimiento de contraseña y corrección administrativa de asignaciones.
8. Perfil (fase 2): generación y renovación del código de vinculación de Telegram.

## Seguridad y despliegue

- Contraseñas con hash resistente (por ejemplo, Argon2 o bcrypt).
- Sesiones de servidor con cookies `HttpOnly`, `Secure` en HTTPS y `SameSite` adecuado.
- Las sesiones del panel no serán permanentes ni tendrán opción de "recordarme": expirarán tras una hora. Antes de vencer, el usuario podrá extenderlas por una hora adicional; si no lo hace, deberá volver a iniciar sesión. Esta política no aplica al bot de Telegram, que se autoriza mediante la vinculación persistente de la cuenta de Telegram con el usuario.
- Autorización centralizada por rol y validación de entrada en servidor.
- Protección CSRF en formularios que cambian datos y límites básicos sobre intentos de inicio de sesión.
- Tras tres intentos consecutivos fallidos, la cuenta se inhabilitará para prevenir accesos no autorizados. El evento se auditará y un administrador deberá reactivarla o restablecer su contraseña.
- Configuración sensible por variables de entorno, incluida la conexión a base de datos, secreto de sesión y credenciales del bot.
- El primer administrador se creará con un comando npm local. El comando generará una contraseña aleatoria, la mostrará una sola vez en consola y guardará únicamente su hash. Un segundo comando npm permitirá al administrador de infraestructura restablecer una contraseña olvidada; también generará una contraseña aleatoria y reactivará la cuenta si estaba bloqueada. No existirá una contraseña predeterminada pública.

## Actualización automática del dashboard

El dashboard se actualizará sin recargar manualmente la página para reflejar los estados calculados por el tiempo. Cada usuario podrá elegir un intervalo local de 1, 3, 5, 10 o 30 minutos. La preferencia se guardará solo en el navegador (por ejemplo, `localStorage`) y se aplicará a esa sesión de navegador; no se almacenará en la base de datos. La actualización solicitará datos actuales al servidor y preservará los filtros visibles cuando sea posible.

## Bot de Telegram (fase 2)

El bot nunca será abierto: solo responderá a identificadores de Telegram vinculados con usuarios activos. Mediante menús guiados podrá mostrar estados, buscar VPN, crear una asignación y deshabilitar una asignación. Las operaciones reutilizarán los mismos servicios de dominio que el panel, para aplicar idénticas validaciones, permisos y auditoría.

## Manejo de errores

- Las operaciones de asignación y deshabilitación se ejecutan en transacción.
- Una restricción de base de datos reforzará que exista una sola asignación abierta por VPN.
- Errores de validación se mostrarán de forma clara sin perder los datos introducidos.
- Accesos sin sesión o sin permisos devolverán una respuesta segura y no revelarán información sensible.
- Los fallos inesperados se registrarán en el servidor con un identificador de solicitud, sin exponer detalles internos al usuario.

## Pruebas

- Unitarias: cálculo de estados según fecha local, validación de intervalos y permisos por rol.
- Integración: asignación, bloqueo de reasignación mientras exista una abierta, deshabilitación por otro usuario y trazabilidad de auditoría.
- End-to-end básica: inicio de sesión, filtrado por estado y flujo de asignación/deshabilitación.
- Fase 2: vinculación de Telegram, rechazo a cuentas no autorizadas y auditoría de comandos.

## Fuera de alcance inicial

- Aprovisionamiento o deshabilitación automática en el proveedor de VPN.
- Notificaciones automáticas de vencimiento.
- Múltiples organizaciones o aislamiento multiempresa.
- Bot de Telegram, hasta finalizar y validar la fase 1.
