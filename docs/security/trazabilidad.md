# Trazabilidad de SecureVault

| RF | Control implementado | Estado y evidencia |
| --- | --- | --- |
| RF-01 Registro | Zod, normalización, unicidad, Argon2id y rol inicial user. | **Producción.** Dos cuentas sintéticas registradas con HTTP 201. Hash verificado con transacción revertida. |
| RF-02 Sesión | Cookie protegida, HMAC, renovación, expiración y revocación. | **Producción.** Inicio, persistencia, cierre y rechazo 401 tras revocación. Expiración en PostgreSQL aislado. |
| RF-03 Roles | Autorización en servidor, UI protegida y protección del último admin. | **Parcial.** Usuario común recibe 403 en producción. Acceso positivo y cambio de rol en suite aislada. |
| RF-04 Notas | CRUD, búsqueda privada, AES-GCM, RLS, paginación y cuota. | **Producción.** Operaciones, búsqueda, persistencia y tres rechazos 404 al operar sobre la nota ajena. Cifrado confirmado en Supabase. |
| RF-05 Perfil | Cifrado del teléfono y presentación enmascarada. | **Producción.** Actualización autenticada y respuesta con solo cuatro cifras visibles. Cifrado confirmado en Supabase. |
| RF-06 Recuperación | Token efímero, huella, consumo atómico y revocación. | **Verificado manualmente en producción por el propietario.** Recepción, cambio de contraseña, login, cuenta activa y conservación de «Prueba de producción». En aislamiento se probaron caducidad, concurrencia, uso único, revocación y transporte simulado. [Evidencia RF-06](../evidence/validacion-final.md#evidencia-de-cierre-de-rf-06) |
| RF-07 Administración | Lista de usuarios, estado, roles, bitácora filtrable y alerta. | **Parcial.** Administración y bitácora probadas con admin aislado. Producción verificó denegación a usuario común. |
| RF-08 Salud | Respuesta mínima. | **Producción.** Render devolvió 200 y `{"status":"ok"}`. |

## OWASP Top 10:2025

La línea base es del 26 de noviembre de 2026. El cierre manual de RF-06 se registró el 28 de noviembre. [Lista oficial de OWASP](https://top10.owasp.org/2025/)

| Categoría | Mitigación y referencia | Evidencia y límites |
| --- | --- | --- |
| A01 Control de acceso | [Sesión y rol](../../backend/src/middleware/session.js), [propiedad de notas](../../backend/src/routes/notes.js), [RLS](../../database/migrations/20261125173538_securevault_schema.sql) y [destino fijo](../../frontend/api/proxy.js). | **Producción.** Acceso ajeno 404, rol común 403, sin sesión 401, CSRF 403. La consulta bajo RLS devolvió cero filas para la nota ajena. |
| A02 Configuración | [Helmet, CORS y errores de Express](../../backend/src/app.js), [CSP y HSTS de Vercel](../../frontend/vercel.json). | **Parcial.** HTTPS, cabeceras, cookies y CORS exacto comprobados. El propietario confirmó el alcance limitado de la clave de Brevo en Render. La nota A o superior de SecurityHeaders queda pendiente. |
| A03 Cadena de suministro | Lockfiles, npm ci, [Dependabot](../../.github/dependabot.yml) y [workflow](../../.github/workflows/ci.yml). | **Verificado.** npm audit devolvió cero, tres trabajos de CI aprobados y Gitleaks sin hallazgos. |
| A04 Criptografía | [Argon2id, AES-GCM, HMAC](../../backend/src/utils/crypto.js) y [pool PostgreSQL](../../backend/src/config/database.js). | **Producción.** Supabase verificó TLS 1.3, hash Argon2id y tres campos cifrados. Certificados válidos en ambos dominios. SSL Labs calificó A+ y A en Vercel, y A+ en los dos endpoints de Render. |
| A05 Inyección | PostgreSQL con parámetros, [esquemas estrictos](../../backend/src/utils/validation.js), renderizado de texto de React y CSP sin scripts inline. | **Parcial.** Revisión del código, validación y tratamiento literal en local. Evidencia específica de herramientas externas pendiente. |
| A06 Diseño inseguro | [Modelo STRIDE](stride.md), [flujo de datos](../architecture/flujo.md), cuotas y base con permisos mínimos. | **Verificado.** Límites en suite aislada y controles de aislamiento en producción. Pruebas de carga fuera del alcance. |
| A07 Fallos de autenticación | [Autenticación y cuotas](../../backend/src/routes/auth.js), sesiones revocables, mensajes genéricos y recuperación de uso único. | **Parcial.** Revocación pública aprobada. Expiración, bloqueo progresivo y 429 en la suite aislada. Recuperación pública de extremo a extremo confirmada manualmente por el propietario. |
| A08 Integridad del software o datos | [Checksums de migración](../../backend/src/scripts/migrate.js), AAD, revisión y CI. | **Verificado.** Prueba de alteración y contexto GCM en local. SRI y verificación JWT no aplican a recursos propios y sesiones opacas. |
| A09 Registro y alertas | [Pino con redacción](../../backend/src/config/logger.js), [bitácora](../../backend/src/services/audit.js) y alerta por intentos fallidos. | **Parcial.** Prueba aislada de bitácora y alerta; permisos remotos de solo lectura e inserción en bitácora. Panel privado y alertas externas pendientes. |
| A10 Manejo de condiciones excepcionales | [Errores genéricos](../../backend/src/app.js), [arranque por etapas](../../backend/src/config/startup.js), cierre y timeouts. | **Parcial.** Aprobó la suite con fallos de configuración y diagnóstico seguro. Reinicio por fallo y arranque en frío en producción sin corroborar. |

[Evidencia reproducible y pendientes](../evidence/validacion-final.md) · [Checklist de la rúbrica](../evaluation/checklist.md)
