# Estado de publicación y verificación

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
