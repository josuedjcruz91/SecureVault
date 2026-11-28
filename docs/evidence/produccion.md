# Historial de publicación y verificación

Los estados de esta página corresponden a cada fase histórica. La integración autenticada y el origen definitivo se verificaron después de fase 04. [Estado y resultados actuales](validacion-final.md)

## Supabase SecureVault

- El conector verificó el proyecto jrblpialcgmdicmlsnoj con nombre SecureVault, estado ACTIVE_HEALTHY y PostgreSQL 17.
- El archivo CA oficial descargado por el usuario se validó como CA X.509 PEM vigente y se configuró en el entorno local. La lectura comprobó que el valor recupera exactamente el PEM. El certificado y los archivos de entorno están excluidos de Git.
- La negociación PostgreSQL SSLRequest confirmó TLS 1.3 con cadena y hostname autorizados en el Session pooler, puerto 5432. La prueba de TLS se cerró antes de transmitir una credencial.
- La ejecución de db:check con la CA llegó a autenticación y devolvió 28P01. La comprobación local identificó que la URL todavía contiene un marcador de contraseña. La configuración ahora rechaza ese marcador antes de abrir el pool.
- Por la vía del conector, SELECT 1 AS connected devolvió 1 y confirmó la base postgres. El esquema securevault y el rol securevault_app aún no existen. La consulta mediante conector y la prueba TLS por socket son comprobaciones independientes. La sesión autenticada de pg permanece pendiente.
- Los asesores de seguridad, rendimiento y salud devolvieron cero avisos en la inspección previa a migrar. Hay que repetirlos tras aplicar el esquema.
- La comprobación de parámetros de logs detectó que postgres no puede cambiar log_parameter_max_length. El migrador ahora inspecciona si se registrarían parámetros antes de provisionar. La contraseña se conserva localmente y el SQL recibe un verificador SCRAM como parámetro, sin incluirlo en texto de DDL.
- Migración remota, rol limitado y pruebas funcionales remotas pendientes. Hasta obtener una credencial real solo se realizaron consultas de lectura con el conector.

## Publicación y entrega

| Destino | Estado |
| --- | --- |
| GitHub | GitHub CLI oficial disponible en entorno temporal. Cuenta personal sin autenticar al verificar. Remoto, URL y GitHub Actions hospedado pendientes. |
| Render | Blueprint con Free, Node, raíz backend, sonda /health y despliegues automáticos desactivados. URL, conexión al pooler desde Render y HTTPS público pendientes de acceso y despliegue. |
| Vercel | Configuración de Vite, función proxy y cabeceras preparada. CLI y sesión autorizada no disponibles al verificar. URL, cookies de producción y HTTPS público pendientes. |
| Correo | SMTP externo sin credenciales locales. Render Free bloquea SMTP saliente. Transporte HTTPS de Brevo implementado con pruebas aisladas. Remitente, cuenta y recepción real pendientes. |
| Seguridad | Gitleaks se ejecutó en los commits y en el historial local. Los resultados de auditorías externas y pruebas de humo públicas quedan pendientes de un despliegue real. |

Pasaron 21 pruebas de backend sobre PostgreSQL aislado, incluida la provisión SCRAM con un CREATEROLE no superusuario. Pasó la prueba del proxy. npm ci, ESLint y la compilación de Vite finalizaron correctamente. npm audit informó 0 vulnerabilidades en ambos paquetes. Las comprobaciones locales con dos usuarios y un administrador sintético siguen siendo la evidencia funcional. Consulte la [matriz RF y OWASP](../security/trazabilidad.md) y la [guía de despliegue](../architecture/produccion.md).

## Reanudación del 25 de noviembre de 2026

| Verificación | Resultado |
| --- | --- |
| Credencial del pooler actualizada | El valor pasó la validación de formato, referencia y CA. No se detectaron espacios en los extremos ni indicios de doble codificación. Dos intentos autenticados recibieron 28P01 y el diagnóstico clasificó contraseña rechazada. |
| Estado remoto | El conector de Supabase volvió a obtener SELECT 1 y constató la ausencia del esquema securevault y del rol securevault_app. La migración y los asesores posteriores a la migración permanecen pendientes. |
| GitHub | El conector confirmó josuedjcruz91. La CLI local no encontró una sesión y la consulta al repositorio exacto devolvió 404. No existe remoto configurado en el workspace. |
| Hosting y correo | No se encontró acceso local autorizado a Render o Vercel en CLI o entorno. No se encontraron ambas variables de Brevo configuradas en el entorno local. |
| Regresión | 21 pruebas de backend con PostgreSQL aislado y una del proxy pasaron. Gitleaks escaneó los cinco commits preexistentes sin hallazgos. |

## Migración remota y publicación privada

| Verificación | Resultado |
| --- | --- |
| Conexión administrativa | node-postgres autenticó contra el Session pooler de SecureVault con TLS 1.3 y CA configurada. SELECT 1 AS connected devolvió 1. |
| Migración | El SQL versionado quedó registrado en securevault.schema_migrations. Se crearon el esquema privado y las tablas users, notes, sessions, password_reset_tokens, security_events, rate_limits y schema_migrations. |
| Provisión | La primera comprobación del rol nuevo devolvió 28P01 después de confirmar el DDL. Se reprovisionó únicamente securevault_app con SCRAM de 4096 iteraciones, compatible con el pooler. Un reintento posterior confirmó el acceso. La CA se conservó. [Notas de Supavisor](https://github.com/supabase/supavisor/releases) |
| Rol de ejecución | db:check informó TLS 1.3, socket autorizado, base y rol verificados, y restrictedRole verdadero. El backend local usa securevault_app. La credencial administrativa queda en .env.migration, excluido de Git y separado del entorno de ejecución. |
| Prueba remota de RLS | Con dos usuarios sintéticos dentro de una transacción revertida, el rol limitado registró las cuentas de prueba, escribió una nota cifrada, leyó y descifró la propia y obtuvo cero filas al leer o actualizar la ajena. Se comprobó que el contexto de identidad no sobrevivió al rollback. |
| Permisos | Se verificó que el rol carece de BYPASSRLS, SUPERUSER, CREATEROLE, CREATEDB, CREATE en securevault y UPDATE, DELETE o TRUNCATE sobre la bitácora. Se observaron seis tablas con RLS y 13 políticas. |
| Backend conectado | Express inició contra Supabase y respondió salud 200, notas sin sesión 401 y mutación sin CSRF 403 desde loopback. |
| Asesores posteriores | Seguridad y salud sin avisos. Rendimiento señaló ocho políticas por auth_rls_initplan y diez índices sin uso registrado. Las políticas señaladas ya envuelven current_setting en subconsultas escalares. Se conservaron políticas e índices y queda pendiente evaluar planes con carga representativa. |
| GitHub | Repositorio privado publicado con los seis commits originales. La ejecución inicial en main pasó. [Repositorio privado](https://github.com/josuedjcruz91/SecureVault) · [CI inicial](https://github.com/josuedjcruz91/SecureVault/actions/runs/45694909181) |
| Hosting y correo | Render Free, Vercel Hobby y Brevo siguen pendientes de acceso autorizado. Aún no hay URLs de hosting, cookies públicas observadas ni entrega real de correo. |

## Recuperación del primer despliegue en Render

Los registros del primer despliegue, aportados por el usuario, muestran que Render ejecutó f761c33 con Yarn y npm start. El proceso inició en localhost en el puerto 3000 y agotó el tiempo de detección. Ese commit solo usaba 0.0.0.0 cuando NODE_ENV era production. Los registros permiten identificar la rama de arranque que se ejecutó. El valor exacto de NODE_ENV en el panel no pudo inspeccionarse. El mensaje sobre .env ausente es informativo porque npm start admite variables provistas por la plataforma.

La corrección utiliza RENDER=true como señal de producción, exige PORT en Render, mantiene el origen HTTPS obligatorio y registra la dirección real del listener. El desarrollo local conserva 127.0.0.1. El Blueprint ya especificaba Free, backend, npm ci, npm start, /health y NODE_ENV=production. En el servicio existente se deben confirmar esos valores directamente.

Se inició el backend con RENDER=true, NODE_ENV=development y PORT=18734 en un entorno local controlado. El log confirmó host 0.0.0.0, puerto 18734 y production verdadero. Una solicitud HTTP por una interfaz IPv4 distinta de loopback devolvió 200 y {"status":"ok"} en /health, mientras que la API devolvió 403 sin HTTPS. La aplicación se conectó a Supabase con TLS 1.3, CA y hostname validados y securevault_app. Pasaron 24 pruebas de backend y una prueba del proxy. npm ci, lint, compilación y auditorías se completaron con cero vulnerabilidades. La URL pública y el nuevo despliegue quedan pendientes de acceso al servicio existente de Render.

## Incidente de arranque del 26 de noviembre de 2026

Render informó instalación correcta y salida 1 antes de abrir un puerto con 48f0b54. El mensaje http_startup_error con db_check_failed era compartido por fallos de HTTP, llaves, correo, TLS y otras inicializaciones. No identifica la causa subyacente. La línea sobre .env ausente es informativa cuando Render inyecta las variables. La consulta pública de /health agotó 20 segundos sin respuesta HTTP. El entorno privado del servicio no estaba accesible desde la sesión de verificación.

Se añadieron las etapas de configuración HTTP, cifrado, sesión, proxy y correo, así como las etapas de PostgreSQL y listener. Los errores imprimen únicamente etapa, categoría, código y, cuando procede, nombres de variables. El arranque en producción exige la CA PEM oficial, admite saltos de línea reales y escapados, mantiene validación de cadena y hostname, y verifica el rol limitado y los permisos del esquema antes de escuchar.

La reproducción local ejecutó el servidor desde un directorio sin .env, con variables de proceso, el PEM escapado y el mismo acceso limitado verificado a Supabase. El proceso informó db_ready con TLS 1.3 y escuchó en 0.0.0.0:18734. Desde una interfaz distinta de loopback, /health devolvió 200 y una petición a la API sin el secreto del proxy devolvió 403. Se probaron además configuraciones inválidas y la ausencia de valores sensibles en la salida. El origen HTTPS de la reproducción era reservado para pruebas. El DNS, la conectividad de salida y los valores reales de Render siguen pendientes de comprobación en Oregon.

## Fase 04. Publicación del frontend e integración

| Verificación | Resultado |
| --- | --- |
| Render | Servicio existente confirmado en https://securevault-mttw.onrender.com. GET /health respondió 200 con {"status":"ok"}. El usuario confirmó Live y conexión PostgreSQL TLS 1.3 con rol restringido. |
| Vercel | La CLI autenticó a josuedjcruz91 y la API confirmó el plan Hobby del workspace secure-vault6. La lista inicial estaba vacía. Se creó un proyecto securevault y se vinculó al directorio frontend. Build real con npm ci, npm run build y salida dist. [Frontend](https://securevault-ashy.vercel.app) · [Despliegue final](https://vercel.com/secure-vault6/securevault/B19hSruoy7fPU1C73PLDL3rjEHrW) |
| Secretos y proxy | RENDER_API_ORIGIN y PROXY_SHARED_SECRET quedaron en las variables de producción del servidor Vercel. El secreto existente fue aceptado por Render y llegó a través de la función proxy. El navegador recibió únicamente la cookie y el token CSRF previstos. |
| Incidente de enrutamiento | La ruta reescrita GET /api/notes devolvía 400 mientras la función directa devolvía 401. El parámetro de captura adicional path reproducía el fallo en la llamada directa. Se retiraron los parámetros de enrutamiento antes de reenviar y se añadió un caso de regresión. El nuevo despliegue devolvió 401 en notas con y sin consulta. |
| SPA, HTTPS y cliente | Las rutas /, /entrar y /app/notas devolvieron 200 al acceder directamente por HTTPS con CSP y HSTS. Chrome comprobó 1440×900 y 390×844 sin desbordamiento horizontal y la redirección del enlace privado a inicio de sesión. |
| Seguridad pública | Sesión y lista de notas sin autenticación devolvieron 401. La mutación sin CSRF y la de origen ajeno devolvieron 403. La cookie CSRF __Host- llegó con HttpOnly, Secure, SameSite=Strict y Path=/. |
| Origen de Render | El origen del frontend no apareció en el encabezado CORS del backend y una mutación con CSRF válido desde ese origen devolvió 403. La sesión de trabajo carece de acceso al panel de Render. Debe actualizarse FRONTEND_URL al dominio definitivo. |
| Pruebas dependientes del origen | Pendientes registro, sesión autenticada y cierre, CRUD e aislamiento a través del proxy, perfil, cookie de sesión y denegación administrativa para un usuario autenticado. La prueba no creó cuentas mientras el origen estaba bloqueado. |
| Brevo y arranque en frío | Faltan pruebas de recepción con un remitente autorizado. No se comprobó el estado de suspensión de Render antes de consultar la sonda. |
| Validación | 27 pruebas de backend y una del proxy. ESLint, build y auditorías pasaron con cero vulnerabilidades. Gitleaks no detectó secretos. CI del commit desplegado e4023b1 pasó en los tres trabajos. [GitHub Actions](https://github.com/josuedjcruz91/SecureVault/actions/runs/45775358389) |

[Registro de incidentes](incidentes.md)

## Cierre posterior de recuperación

Las observaciones anteriores corresponden a fases históricas. El cierre de RF-06 se registró el 28 de noviembre con evidencia manual del propietario. [Validación final consolidada](validacion-final.md#evidencia-de-cierre-de-rf-06)
