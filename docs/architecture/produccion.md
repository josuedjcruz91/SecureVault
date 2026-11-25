# Preparación de producción

## Render

Usar render.yaml con raíz backend, Node.js 24, npm ci y npm start. Render termina HTTPS y Express confía en el proxy inmediato para el esquema HTTPS. La función de Vercel y Render comparten PROXY_SHARED_SECRET; la API productiva rechaza peticiones sin ese secreto e IP válida. El listener se publica solo después de validar conexión y esquema. El Blueprint usa la comprobación TCP del proveedor; probar GET /health mediante HTTPS desde fuera después del despliegue.

Configurar DATABASE_URL del rol limitado, DATABASE_CA_CERT, DATA_ENCRYPTION_KEY, SESSION_SECRET, PROXY_SHARED_SECRET y FRONTEND_URL. Si se activará correo, añadir las cinco variables SMTP. Añadir versiones antiguas de llaves solo durante migraciones de cifrado. Guardar siempre la credencial administrativa fuera de Render. [Servicios web](https://render.com/docs/web-services) · [Comprobaciones de salud](https://render.com/docs/health-checks)

## Vercel

Elegir frontend como directorio raíz. vercel.json configura compilación, SPA, cabeceras y reenvío de /api a la función proxy. Configurar RENDER_API_ORIGIN con el origen real *.onrender.com y PROXY_SHARED_SECRET con el mismo valor configurado en Render. Estas variables pertenecen al entorno de servidor de Vercel. Mantener las variables de PostgreSQL, cifrado y sesión solo en Render. El proxy preserva Set-Cookie y limita métodos, rutas, tiempos y tamaño.

Probar que Vercel reenvía el origen exacto y la dirección de cliente de x-vercel-forwarded-for, y que Render registra HTTPS antes de publicar. Verificar cookies __Host-, Secure, HttpOnly y SameSite=Strict desde el origen de Vercel. Confirmar que la API directa de Render rechaza /api sin autenticación de proxy. [Funciones Node.js](https://vercel.com/docs/functions/runtimes/node-js) · [Encabezados de petición de Vercel](https://vercel.com/docs/headers/request-headers)

## GitHub y aceptación

Render y Vercel tienen despliegues automáticos desactivados. Crea el remoto propio de SecureVault y activa controles de rama que exijan lint, pruebas con PostgreSQL, compilación, auditorías npm y Gitleaks. Publica únicamente un commit verificado con aprobación explícita. Conserva la trazabilidad del commit desplegado y configura revisión de cambios, recuperación y alertas.

Para la aceptación externa quedan conexión de Render a Supabase, ejecución de GitHub Actions en el remoto, flujo de correo SMTP, TLS de ambos orígenes, cookies a través del proxy y revisión de cabeceras. Si se necesitan ZAP, SSL Labs o Security Headers, sus resultados deberán corresponder a un despliegue real autorizado.
