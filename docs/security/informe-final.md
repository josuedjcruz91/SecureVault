# Informe técnico de seguridad

El laboratorio *Sistema seguro en Node.js: OWASP Top 10:2025, cifrado, hash y despliegue a producción* se contrastó con el código, la suite aislada y la instalación pública de SecureVault el 26 de noviembre de 2026. La evaluación cubre Vercel, Render y el proyecto propio de Supabase. Las pruebas públicas se limitaron a cuentas y datos sintéticos.

## Fronteras y controles

El navegador consume `/api` en el origen Vercel. La función del servidor reenvía a un destino HTTPS fijo en Render y adjunta el secreto compartido. Express verifica origen, sesión y CSRF, autoriza la operación y asigna la identidad al contexto local de la transacción. El pooler exige TLS con CA y hostname verificados, y PostgreSQL aplica RLS bajo el rol restringido. El modelo cubre suplantación, cambios no autorizados, repudio, exposición, agotamiento y elevación. [Flujo de datos](../architecture/flujo.md) · [Modelo STRIDE](stride.md)

## Decisiones criptográficas

Las contraseñas se comprueban con Argon2id, sal por hash, 19 MiB, dos iteraciones y paralelismo 1. El título, el cuerpo de la nota y el teléfono se guardan con AES-256-GCM, IV aleatorio de 12 bytes y etiqueta de 16 bytes. El contexto autenticado vincula versión, tipo de campo y registro a la cuenta. El servidor puede descifrar al autorizar una lectura. Las sesiones tienen huellas HMAC-SHA256 y los tokens de recuperación, generados con 32 bytes aleatorios, se guardan como huellas SHA-256 con caducidad y un solo consumo.

Perder una llave impide recuperar los datos de esa versión sin un respaldo de la llave. La rotación conserva claves antiguas para lectura y usa la nueva para escrituras. Tras ensayar la restauración, se pueden recifrar las filas por lotes y verificar su versión antes de retirar la llave anterior. El formato versionado está implementado y la migración de recifrado es un procedimiento de mantenimiento documentado. [Parámetros y rotación](criptografia.md)

## Resultados y riesgos residuales

- **Acceso y sesiones.** Las pruebas públicas verificaron aislamiento 404, denegación administrativa 403, protección CSRF 403 y revocación 401. La suite aislada verificó expiración, bloqueo progresivo y HTTP 429 con una cuenta sintética, alertas en bitácora y administración autorizada. La sesión usa una credencial opaca con verificación en servidor.
- **Inyección e integridad.** Se revisó la vinculación de parámetros en PostgreSQL, las alternativas fijas de ordenamiento, los esquemas Zod y el renderizado de texto en React. Las pruebas aisladas cubrieron validación, tratamiento literal de texto y detección de alteraciones por GCM. Queda pendiente la evidencia de escáner de la rúbrica. Las respuestas de error observadas y el diagnóstico de arranque se complementan con las pruebas de fail-closed de la suite.
- **Credenciales y dependencias.** ESLint, build y Gitleaks pasaron. npm audit informó cero vulnerabilidades conocidas al momento de la ejecución. Continúan los riesgos por avisos futuros, compromiso del proveedor o compromiso del proceso de aplicación. Las RLS se configuran para el rol de ejecución, que no es propietario y carece de BYPASSRLS. Un propietario o administrador de la base tiene un nivel de confianza distinto.
- **Recuperación.** RF-06 quedó verificado manualmente en producción por el propietario. Confirmó la entrega mediante Brevo, el cambio de contraseña, el inicio de sesión con la nueva, la cuenta activa y la conservación de «Prueba de producción». Confirmó el alcance transaccional de la clave y el remitente verificado. Caducidad, revocación y consumo atómico se verificaron en aislamiento. [Evidencia](../evidence/validacion-final.md#evidencia-de-cierre-de-rf-06) · [Entregabilidad y mínimo privilegio](../architecture/brevo.md)
- **Operación.** La alerta hacia un canal externo queda pendiente. El arranque en frío, el reinicio administrado ante un fallo y el comportamiento con carga representativa carecen de evidencia propia en producción. El plan gratuito admite suspensión y cuotas. Los avisos de rendimiento de los asesores se conservan documentados; proceden de una observación previa sin carga representativa.
- **Alcance.** La matriz incluye las diez categorías y cada resultado se indica con su entorno. SRI y validación de algoritmo JWT no aplican a la arquitectura actual, que sirve recursos propios y usa sesiones opacas. SSL Labs completó ambos informes. Quedan pendientes SecurityHeaders y ZAP Baseline y la preparación de accesos privados para el docente.

[Matriz de trazabilidad](trazabilidad.md) · [Evidencia final](../evidence/validacion-final.md) · [OWASP Top 10:2025](https://top10.owasp.org/2025/)
