# Evidencia de SecureVault

Verificaciones del 25 de noviembre de 2026. Entorno Node.js 24.19.0, npm 11.17.0 y PostgreSQL 18 local.

| Evidencia | Resultado |
| --- | --- |
| Verificación previa de destino | backend/.env existe, tiene modo 600, está ignorado por Git y no está en el índice. La URL pasa el filtro de dominio Supavisor, modo Session 5432, base postgres y sufijo jrblpialcgmdicmlsnoj. Se verificó la presencia de la credencial sin mostrarla. |
| npm run db:check contra Supabase | SELF_SIGNED_CERT_IN_CHAIN con las CA integradas de Node.js. La conexión se interrumpió antes de las consultas. SELECT 1 AS connected, identidad del servidor y protocolo TLS autenticado siguen pendientes tras instalar la CA. |
| Migración en PostgreSQL local | El SQL se aplicó a una instancia temporal por socket Unix privado. Esquema securevault, seis tablas funcionales y rol securevault_app. El proceso de provisión por Supavisor y la tabla de historial del ejecutor todavía requieren verificación hospedada. |
| Permisos y RLS | Las pruebas comprobaron que el rol de ejecución no crea esquemas o tablas permanentes, no cambia privilegios, no reescribe la bitácora y no cambia roles en forma directa. Se comprobó que el contexto de usuario desaparece al confirmar una transacción. |
| Backend | npm ci, npm run lint y suite HTTP/PostgreSQL aprobados. 14 pruebas pasaron, sin fallos ni omisiones. Incluye dos cuentas sintéticas, permisos cruzados, almacenamiento cifrado, sesión, renovación, bloqueo, cuota, CSRF y recuperación concurrente. |
| Frontend | npm ci, npm run lint, npm test del proxy y npm run build aprobados. Chrome en 1440×900 y 390×844 verificó registro, inicio y cierre de sesión, creación y eliminación con confirmación, texto literal, 403, 404, navegación móvil y perfil contra PostgreSQL local. |
| Correo | La prueba capturó el correo con transporte aislado, verificó el enlace con fragmento, expiración y uso único. SMTP externo pendiente. |
| Auditoría y secretos | npm audit --audit-level=high informó 0 vulnerabilidades en frontend y backend. El log de la última suite no contenía los marcadores sensibles sintéticos buscados. Gitleaks 8.30.1 se usa antes de cada commit sobre el índice. |
| Producción | Configuración de Render, Vercel y CI preparada. Despliegue, conectividad remota, escáneres externos y GitHub Actions hospedado pendientes. |

El sandbox requirió permisos para abrir sockets locales y probar el acceso a Supavisor. La prueba local utiliza una instancia separada, con registros sintéticos, y no prueba ni sustituye el TLS del pooler. No se ejecutó DDL remoto.
