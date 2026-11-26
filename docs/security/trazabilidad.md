# Trazabilidad de SecureVault

| RF | Implementación | Evidencia o pendiente |
| --- | --- | --- |
| RF-01 Registro | Normalización, Zod, unicidad, Argon2id y rol inicial user. | PostgreSQL local y navegador. |
| RF-02 Sesión | Cookie protegida, digests HMAC, expiración, renovación, cierre y revocación. | HTTP local y navegador. Cookie Secure y proxy pendientes de hosting real. |
| RF-03 Roles | Autorización de servidor, UI protegida y protección del último admin. | Administrador sintético y usuario común en PostgreSQL local. Bootstrap hospedado pendiente. |
| RF-04 Notas | CRUD, búsqueda privada, cifrado autenticado, paginación y cuota. | Dos usuarios, persistencia cifrada, acceso cruzado y navegación local. |
| RF-05 Perfil | Cambios de nombre y contraseña, teléfono cifrado y enmascarado. | HTTP local y navegación del perfil. |
| RF-06 Recuperación | Token efímero de un solo uso, consumo atómico y revocación. | Caducidad, concurrencia y transporte aislado probados. Recepción real pendiente. Transporte HTTPS para Render Free probado en aislamiento. |
| RF-07 Administración | Cuentas, estado y roles; bitácora filtrable y alertas. | HTTP local. Operación administrativa remota y destino de alertas pendientes. |
| RF-08 Salud | Respuesta mínima en Express. | Pruebas HTTP locales. |

OWASP Top 10 es una guía para verificar controles y riesgos, no una certificación del producto. [OWASP Top 10:2025](https://top10.owasp.org/2025/)

| Categoría | Controles | Verificación y pendientes |
| --- | --- | --- |
| A01 Control de acceso | RLS, propiedad, revisión de sesión y rol, CSRF y proxy de destino fijo. | Verificado localmente. Permisos de Supabase y cabeceras de proxy hospedado pendientes. |
| A02 Configuración | Helmet, CSP, HSTS, CORS exacto, guardia de origen y cookies seguras. | Cabeceras y rechazo HTTP local. HSTS/CSP y proxy reales pendientes. |
| A03 Cadena de suministro | Lockfiles, npm ci, auditorías, Dependabot, Gitleaks y CI. | Auditorías y escaneo local. CI remota y reglas de rama pendientes. |
| A04 Criptografía | Argon2id, AES-GCM y AAD, llaves versionadas, TLS autenticado. | Criptografía y persistencia verificadas. CA, hostname y autenticación de securevault_app verificados con TLS 1.3. |
| A05 Inyección | Consultas parametrizadas, Zod, texto escapado por React, CSP. | Validaciones y manejo literal de texto probados localmente. |
| A06 Diseño inseguro | STRIDE, fronteras, cuota de notas, límites, migraciones atómicas y mínimo privilegio. | Modelo documentado y rol probado localmente. Revisar permisos inherentes de Supabase. |
| A07 Fallos de autenticación | Cuotas, bloqueo progresivo, sesión revocable, respuestas genéricas y recuperación de uso único. | Suite HTTP y PostgreSQL local. |
| A08 Integridad | Checksums de migración, AAD, validación y CI. | Prueba de manipulación y contexto GCM. CI hospedada pendiente. SRI no aplica porque no hay scripts de CDN externos. |
| A09 Registro y alertas | Pino con redacción, bitácora protegida contra modificación y alertas por fallos. | Evento de alerta local, pruebas de permisos y escaneo de salida. Notificación externa pendiente. |
| A10 Excepciones | Manejo global genérico, límites, cierre ordenado y arranque con verificación. | Suite HTTP local y rechazo TLS observado. Operación prolongada y fallos de infraestructura pendientes. |

## Estado de producción

RF-01 a RF-08 se probaron localmente. La verificación pública está pendiente para las ocho funciones. Los controles A01 a A10 se prueban en el alcance indicado arriba. El TLS 1.3 autenticado del pooler se verificó sin SQL en esa misma conexión. Supabase respondió SELECT 1 por la vía del conector y no se aplicó DDL remoto. Consulte las [evidencias de publicación](../evidence/produccion.md).

## Evidencia posterior a la migración

RF-01 y RF-04 tienen evidencia adicional de inserción sintética, cifrado y aislamiento en Supabase. RF-08 respondió 200 desde el backend local conectado. RF-02 y A01 tienen evidencia adicional de rechazo 401 sin sesión y 403 sin CSRF. A03 cuenta con una ejecución inicial exitosa de GitHub Actions. A04 se verificó con TLS 1.3 para securevault_app. Las demás pruebas funcionales públicas, cabeceras de hosting y correo real permanecen pendientes.

## Evidencia pública de fase 04

- **RF-08** respondió 200 en Render. **RF-02** mostró 401 para rutas privadas sin sesión y 403 al omitir CSRF. RF-01 a RF-07 conservan la evidencia anterior de integración local. Sus operaciones autenticadas a través del dominio público esperan el origen definitivo en Render.
- **A01 y A07** tienen evidencia de rutas privadas rechazadas y de exigencia de CSRF en el proxy público. **A02 y A04** tienen evidencia de HTTPS, CSP, HSTS y cookie CSRF Secure, HttpOnly, SameSite=Strict y Path=/. La cookie de sesión y el origen exacto requieren una prueba autenticada.
- **A03 y A08** se verificaron para el frontend desplegado mediante CI, npm ci, auditoría, build y escaneo de secretos. **A05** cuenta con la regresión del proxy que descarta campos de enrutamiento y mantiene la validación estricta de las consultas. Los estados de **A06**, **A09** y **A10** se mantienen según las pruebas existentes. La entrega real de correo y el arranque en frío permanecen pendientes.

[Resultados detallados](../evidence/produccion.md)
