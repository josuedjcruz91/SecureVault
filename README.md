# SecureVault

Bóveda web para notas privadas y datos personales. Incluye cuentas, sesiones revocables, notas cifradas, perfil, recuperación por correo y administración. La aplicación se probó contra PostgreSQL aislado y el backend inició contra Supabase con el rol limitado. El [repositorio privado está publicado en GitHub](https://github.com/josuedjcruz91/SecureVault). Consulta el [estado de Supabase y del despliegue](docs/evidence/produccion.md) antes de iniciarla con el pooler.

## Producción

- [Frontend de SecureVault](https://securevault-ashy.vercel.app)
- [Sonda pública del backend](https://securevault-mttw.onrender.com/health)
- [Validación de producción y pendientes](docs/evidence/validacion-final.md)
- [Incidentes de puesta en producción](docs/evidence/incidentes.md)
- [Brevo, mínimo privilegio y límites de entrega](docs/architecture/brevo.md)

El propietario verificó manualmente RF-06 en producción. Recibió el correo enviado mediante Brevo, restableció la contraseña e inició sesión con la nueva. La cuenta siguió activa y conservó la nota «Prueba de producción». Las pruebas automáticas de recuperación usan un entorno aislado. [Registro del cierre](docs/evidence/validacion-final.md#evidencia-de-cierre-de-rf-06)

## Instalación y arranque

Requiere Node.js 24, npm 11 y Git. Desde la raíz:

~~~sh
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run secrets:setup
npm --prefix backend run db:check
npm --prefix backend run db:migrate
npm --prefix backend run db:check
npm --prefix backend run dev
# En otra terminal
npm --prefix frontend run dev
~~~

Crea primero un archivo local backend/.env a partir de la [plantilla](backend/.env.example). Sigue el [procedimiento de migración](database/migraciones.md) para verificar el proyecto, configurar su CA y reemplazar la URL administrativa por la del rol de aplicación. Si db:check devuelve 28P01 después de validar TLS, revisa la contraseña PostgreSQL de la URL de Session pooler en el panel del proyecto. Conserva la credencial administrativa fuera del entorno de ejecución.

Abre http://127.0.0.1:5173. Vite reenvía /api al backend local en 3000. Mantén 127.0.0.1 en el navegador y en FRONTEND_URL para que coincidan el origen y las cookies. GET http://127.0.0.1:3000/health responde con el estado básico del servicio. Si utilizas la vista previa en 4173, ejecuta el backend con FRONTEND_URL=http://127.0.0.1:4173.

## Variables del backend

| Variable | Uso |
| --- | --- |
| NODE_ENV, PORT | development y 3000 por defecto. En hosting usar production y el puerto del proveedor. |
| FRONTEND_URL | Origen exacto del navegador, sin ruta ni barra final. HTTPS en producción. |
| DATABASE_URL | Session pooler 5432 del proyecto SecureVault, con credencial del rol securevault_app para la ejecución. |
| DATABASE_CA_CERT | PEM de confianza de Supabase con saltos reales o secuencias literales \n. |
| DATA_ENCRYPTION_KEY | Llave de cifrado de 32 bytes codificada en base64url. |
| DATA_ENCRYPTION_KEY_VERSION | Versión activa, entero de 1 a 255. |
| DATA_ENCRYPTION_PREVIOUS_KEYS | Versiones antiguas en formato versión:llave, separadas por comas. |
| SESSION_SECRET | Llave HMAC de 32 bytes en base64url. Rotarla invalida las sesiones. |
| PROXY_SHARED_SECRET | Secreto compartido por Render y la función proxy de Vercel. Reservado para HTTPS en producción. |
| BREVO_API_KEY, BREVO_FROM | Entrega de recuperación por HTTPS, compatible con Render Free. |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM | Entrega de recuperación. Puerto 465 con TLS o 587 con STARTTLS obligatorio. Se requieren todas juntas. |

El frontend local usa rutas relativas. Vercel usa RENDER_API_ORIGIN y PROXY_SHARED_SECRET únicamente en la función de servidor.

## Validación sin Supabase

~~~sh
npm --prefix backend run lint
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
bash backend/tests/with-postgres.sh
npm --prefix backend audit --audit-level=high
npm --prefix frontend audit --audit-level=high
~~~

La suite crea su propia instancia PostgreSQL temporal por socket Unix privado y carga la migración. Si PostgreSQL está fuera del PATH, indica su directorio de binarios con PG_BIN. Usa cuentas sintéticas y captura correo con un transporte en memoria. npm --prefix backend test ejecuta las pruebas unitarias y HTTP básicas cuando la instancia de integración no está habilitada.

## Reproducir el despliegue

1. Verifica que la revisión haya pasado los tres trabajos de GitHub Actions. Confirma el proyecto Supabase independiente y prepara el esquema y rol mediante la [guía de migración](database/migraciones.md). El despliegue del servidor usa la identidad limitada.
2. En el servicio Render existente, elige la raíz `backend`, build `npm ci`, inicio `npm start` y sonda `/health`. Configura las variables del servidor en el panel con el origen HTTPS final del frontend y conserva el puerto asignado.
3. En Vercel enlaza `frontend` al proyecto existente de tipo Vite. Instala con `npm ci`, compila con `npm run build` y usa `dist` como salida. Configura `RENDER_API_ORIGIN` y `PROXY_SHARED_SECRET` solo para la función del servidor.
4. Promueve la revisión aprobada desde los servicios existentes. Comprueba salud, redirección a HTTPS y una operación autenticada desde el frontend. La [guía de producción](docs/architecture/produccion.md) detalla los controles y ajustes.

## Entregables del laboratorio

- [Investigación de despliegue](docs/research/despliegue-produccion.pdf) y [checklist original contrastado](docs/evaluation/checklist.md).
- [Informe de seguridad](docs/security/informe-final.md), [matriz RF y OWASP](docs/security/trazabilidad.md) y [evidencias finales](docs/evidence/validacion-final.md).
- [Guion de demostración de 10 minutos](docs/evaluation/guion.md) y [cronología de incidentes](docs/evidence/incidentes.md).

## Referencias del repositorio

- [Arquitectura](docs/architecture/arquitectura.md) y [flujo de datos](docs/architecture/flujo.md).
- [Modelo y políticas](database/modelo.md) y [migraciones](database/migraciones.md).
- [Modelo STRIDE](docs/security/stride.md), [criptografía](docs/security/criptografia.md) y [matriz RF y OWASP](docs/security/trazabilidad.md).
- [Configuración de producción](docs/architecture/produccion.md) y [evidencias](docs/evidence/fase-2.md).
