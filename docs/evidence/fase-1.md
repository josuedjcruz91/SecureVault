# Verificación local de la fase 1

Comprobaciones ejecutadas el 25 de noviembre de 2026 con Node.js 24.19.0, npm 11.17.0, Git 2.39.2 (Apple Git-143) y Gitleaks 8.30.1.

| Comando o comprobación | Resultado observado |
| --- | --- |
| `git init -b main` y `git status --short --branch` | Repositorio local inicializado en `main`, sin commits. |
| `npm --prefix backend ci` y `npm --prefix frontend ci` | Ambos lockfiles permitieron una instalación limpia. npm avisó sobre el script no aprobado de la dependencia opcional `fsevents`. |
| `npm --prefix backend run lint` y `npm --prefix frontend run lint` | Ambos finalizaron con código 0. |
| `npm --prefix backend test` | 4 pruebas pasaron. Cubren salud, cabeceras, CORS, 404 y rechazo de HTTP en modo producción sin proxy confiable. Se usaron puertos efímeros. |
| `node --env-file-if-exists=.env src/server.js` desde `backend/` y `curl -i http://127.0.0.1:3000/health` | El servidor inició y respondió HTTP 200 con `{"status":"ok"}`. |
| `npm --prefix frontend run build` | Vite 8.3.8 compiló 18 módulos. |
| Vista previa de Vite y Chrome en modo headless | El DOM mostró el encabezado principal en dos ejecuciones, solicitando ventanas de 1440 y 390 px, en el puerto 4173. |
| `npm audit --audit-level=high` en ambos paquetes | npm informó 0 vulnerabilidades en ambos. |
| `git check-ignore -v` | Confirmó reglas para `.env`, `.env.local`, `.env.production`, `.npmrc`, `.key` y `.pem`. Ambas plantillas `.env.example` quedaron disponibles para versionar. |
| `gitleaks dir --redact` | Sin hallazgos en una copia temporal de los archivos que Git considera versionables. |
| `npm --prefix backend run db:check` sin variables de conexión | Código 2, falta `DATABASE_URL`. La consulta quedó pendiente de credenciales del proyecto independiente. |

El sandbox negó inicialmente la escucha local con `EPERM`. La repetición autorizada ejecutó pruebas HTTP reales. El flujo de GitHub Actions queda preparado para su primera ejecución en el repositorio remoto cuando se configure.
