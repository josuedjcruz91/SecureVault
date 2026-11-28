# Despliegue de SecureVault

El objetivo de los planes gratuitos es una publicación académica no comercial. Render Free suspende el servicio tras 15 minutos sin tráfico y limita recursos y disponibilidad. Vercel Hobby admite uso personal o no comercial y, para integrar Git, utiliza un repositorio de cuenta personal. Si se requiere operación comercial o garantías de disponibilidad, la restricción de coste debe revisarse antes de cambiar de plan. [Render Free](https://render.com/docs/free) · [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Límites de Vercel](https://vercel.com/docs/limits)

~~~mermaid
flowchart LR
  github["GitHub privado · SecureVault"] --> ci["GitHub Actions · PostgreSQL aislado"]
  ci -. "Publicación manual tras CI" .-> vercel["Vercel Hobby · frontend y proxy /api"]
  ci -. "Publicación manual tras CI" .-> render["Render Free · Express"]
  browser["Navegador"] -->|"HTTPS · mismo origen"| vercel
  vercel -->|"HTTPS · proxy autenticado"| render
  render -->|"TLS verificado · Session pooler"| supabase[("Supabase · securevault")]
  render -->|"HTTPS · transaccional"| mail["Brevo · recuperación"]
~~~

## 1. Supabase

Verifica el proyecto jrblpialcgmdicmlsnoj y sigue el [procedimiento de migración](../../database/migraciones.md). El primer db:check requiere una credencial PostgreSQL real. Verifica de nuevo tras instalar el rol limitado. Mantén Data API desactivada y el esquema fuera de la exposición. Conserva por separado la credencial administrativa y las llaves de datos existentes.

## 2. GitHub y CI

1. Autentica GitHub CLI en la cuenta personal autorizada, con permisos para repositorio privado y para publicar el workflow. Antes de publicar, ejecuta Gitleaks sobre todo el historial y confirma que el árbol esté limpio.
   La autorización en el navegador debe finalizar también en la terminal que inició gh auth login. Confirma gh auth status y gh api user --jq .login antes de crear el repositorio.
2. Si el nombre está libre y no hay un remoto, ejecuta desde la raíz gh repo create SecureVault --private --source . --remote origin --push. Si el nombre ya existe, verifica la propiedad, privacidad e independencia antes de usar el remoto. Evita crear README o licencias remotas que interfieran con el historial local.
3. Espera el resultado de GitHub Actions para el SHA que vas a desplegar. El flujo usa npm ci, ESLint, auditoría, PostgreSQL temporal para la integración, prueba del proxy, compilación y Gitleaks. No inicies el primer despliegue con una ejecución pendiente o fallida.
4. Render y Vercel tienen despliegues automáticos desactivados en sus archivos de configuración. Si una protección de rama está disponible, exige los checks de CI. La promoción se hace manualmente desde el SHA verificado.

## 3. Render Free

1. En el panel independiente, crea un **Web Service** conectado solo al repositorio SecureVault. Confirma **Free**, rama **main**, entorno **Node**, raíz **backend**, construcción **npm ci**, arranque **npm start** y **Auto-Deploy Off**. El Blueprint fija estos valores y la ruta de salud **/health**. Render asigna PORT. Quita cualquier valor PORT manual que solo se usó para el primer intento y conserva el puerto administrado por Render. El backend activa producción con RENDER=true y registra host y puerto reales. Node 24 está declarado en el paquete.
2. Usa la credencial de aplicación y agrega los nombres indicados abajo en **Environment**. FRONTEND_URL debe ser el origen de producción exacto previsto en el proyecto Vercel, verificado en su panel. Conserva las llaves locales usadas sobre el mismo almacenamiento. El secreto de proxy debe coincidir con el de Vercel.
3. Despliega manualmente el SHA comprobado. Abre la URL HTTPS que asigna Render y verifica GET /health. Comprueba que la petición HTTP externa redirige a HTTPS. El proceso escucha solo después de comprobar el esquema y PostgreSQL con el rol limitado.
4. Render termina TLS en el proxy inmediato. La sonda interna HTTP acepta únicamente GET o HEAD en /health. Las rutas /api mantienen la exigencia de HTTPS y además verifican el secreto del proxy y la IP enviada por Vercel. [Variables de Render](https://render.com/docs/environment-variables) · [Comprobaciones de salud](https://render.com/docs/health-checks) · [TLS de Render](https://render.com/docs/tls)

## 4. Vercel Hobby

1. En la cuenta personal, crea el proyecto independiente desde el repositorio privado de SecureVault. Elige **Vite**, raíz **frontend**, instalación **npm ci**, compilación **npm run build** y salida **dist**. Verifica el dominio del proyecto en el panel y usa ese origen en FRONTEND_URL de Render. Si el flujo de importación crea un primer despliegue, usa solo el SHA con CI verde.
2. En **Settings → Environment Variables → Production**, configura RENDER_API_ORIGIN con el origen HTTPS real de Render y PROXY_SHARED_SECRET con el mismo secreto de Render. Estas variables se consumen en la función Node. Mantén el resto de los secretos en Render.
3. Publica manualmente el SHA verificado y comprueba el dominio HTTPS final. Si cambió el origen del navegador, sincroniza FRONTEND_URL y vuelve a probar. La configuración local de Vercel queda fuera de Git.
4. Verifica que /api conserve el método, Origin, códigos y Set-Cookie. El proxy construye Host para Render, conserva Origin del navegador y obtiene la IP del encabezado del proveedor. Confirma cookies Secure, HttpOnly, SameSite=Strict, Path=/ y prefijo __Host-. Los accesos directos a /api en Render sin secreto deben recibir 403. [Funciones Node de Vercel](https://vercel.com/docs/functions/runtimes/node-js) · [Encabezados de Vercel](https://vercel.com/docs/headers/request-headers)

## Variables de servidor

| Servicio | Variables |
| --- | --- |
| Render | NODE_ENV, PORT, FRONTEND_URL, DATABASE_URL, DATABASE_CA_CERT, DATA_ENCRYPTION_KEY, SESSION_SECRET, PROXY_SHARED_SECRET |
| Render, rotación opcional | DATA_ENCRYPTION_KEY_VERSION, DATA_ENCRYPTION_PREVIOUS_KEYS |
| Render Free, recuperación opcional | BREVO_API_KEY, BREVO_FROM |
| Vercel | RENDER_API_ORIGIN, PROXY_SHARED_SECRET |
| Otros entornos con salida SMTP, alternativa opcional | SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM |

Render Free bloquea las salidas SMTP a 25, 465 y 587. Para recuperación, usa una cuenta Brevo independiente, verifica un remitente en **Senders, Domains & Dedicated IPs**, crea una llave para el servicio en **SMTP & API → API Keys** y configura BREVO_API_KEY y BREVO_FROM en Render. El transporte usa un destino HTTPS fijo. Brevo Free publica 300 envíos diarios. Si falta verificar el remitente, deja el transporte desactivado. Comprueba recepción con un buzón sintético que controle el usuario. [Límites de Render Free](https://render.com/docs/free) · [API de correo de Brevo](https://developers.brevo.com/reference/send-transac-email) · [Cuota de Brevo Free](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan)

## Aceptación y demostración

Crea una cuenta de demostración normal por el formulario. Crea la primera cuenta administrativa desde una terminal privada con npm run admin:create, según la [guía de migraciones](../../database/migraciones.md). Usa contraseñas aleatorias del gestor, guardadas allí, y entrega las credenciales por un canal privado. Para verificar recuperación usa un buzón dedicado que el responsable pueda consultar.

Verifica redirección HTTP, HSTS, CSP, Helmet, ausencia de cabeceras de versión y errores genéricos. Con dos cuentas dedicadas comprueba registro, inicio y cierre, revocación, CRUD y aislamiento de notas, perfil, administración y bitácora. Verifica que la API rechace mutaciones sin CSRF. Confirma persistencia, prefijo Argon2id y ciphertext mediante consultas de solo lectura sobre los registros sintéticos. Evita las pruebas de DDL y las suites con instancias desechables contra producción. Documenta SHA, URLs, tiempos de arranque y resultados reales. Las auditorías externas quedan fuera de esta verificación de humo.

## Estado actual

El esquema y el rol limitado ya están activos en Supabase. El repositorio GitHub privado está publicado y pasó la primera ejecución de CI en main. Render está activo en https://securevault-mttw.onrender.com y Vercel en https://securevault-ashy.vercel.app, dentro del workspace Hobby secure-vault6. Vercel se publicó desde frontend por CLI tras aprobar CI y usa dos variables de servidor. El propietario configuró el origen definitivo en FRONTEND_URL. La comprobación independiente verificó CORS exacto y operaciones autenticadas a través del proxy. Render y Vercel conservan la promoción manual posterior a CI. El propietario confirmó posteriormente el remitente verificado y la recuperación completa en producción. [Integración de Brevo](brevo.md). [Evidencia final](../evidence/validacion-final.md)

## Diagnóstico de arranque en Render

En el servicio existente, verifica Environment antes de un nuevo despliegue. El proceso toma variables inyectadas por Render y no exige un archivo .env. Guarda con **Save only** y usa el commit aprobado en **Manual Deploy → Deploy a specific commit**.

- Conserva NODE_ENV=production y el PORT asignado por Render. FRONTEND_URL requiere el origen HTTPS exacto, sin barra final, ruta ni comillas pegadas.
- Copia DATABASE_URL del rol limitado y del Session pooler del proyecto SecureVault, puerto 5432 y base postgres. El usuario es securevault_app seguido de un punto y jrblpialcgmdicmlsnoj. Conserva la contraseña codificada una sola vez y la URI sin parámetros ni fragmentos.
- Pega DATABASE_CA_CERT como PEM oficial completo, preferentemente con saltos de línea reales, sin comillas envolventes. También se admiten saltos escapados LF y CRLF. TLS sigue validando cadena y hostname con node-postgres.
- Conserva las llaves existentes DATA_ENCRYPTION_KEY, SESSION_SECRET y PROXY_SHARED_SECRET. Mantén las variables de versión si ya se utilizan. DATABASE_PROVISION_PASSWORD y .env.migration pertenecen al aprovisionamiento local. El servicio no necesita esas credenciales.
- Si habilitas correo, configura el proveedor elegido de forma completa. Si el correo no se usa, deja sus variables vacías.

En los logs, la secuencia correcta es db_ready y luego http_listening. Si aparece http_startup_error, registra únicamente stage, category, reason y variables. Un nombre de variable en configuration identifica qué corregir. Authentication indica rechazo del usuario o contraseña del pooler. TLS indica validación de la conexión. DNS, network y timeout indican que debe comprobarse la salida desde Render hacia el host del Session pooler antes de repetir. Permissions indica que debe verificarse el acceso al esquema con el rol limitado. [Variables en Render](https://render.com/docs/configure-environment-variables) · [Conexiones en Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres) · [TLS en node-postgres](https://node-postgres.com/features/ssl)
