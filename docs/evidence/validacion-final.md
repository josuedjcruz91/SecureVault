# Validación final de SecureVault

Línea base del 26 de noviembre de 2026, hora de Costa Rica. Frontend desplegado desde `e4023b1`, backend desde `6c478c6`. Los despliegues se conservaron. El propietario había confirmado el acceso al dashboard y la persistencia de una nota al recargar. La verificación de esta fecha usó cuentas independientes con direcciones reservadas bajo `example.invalid`.

| Área | Alcance | Resultado |
| --- | --- | --- |
| Disponibilidad | [Vercel](https://securevault-ashy.vercel.app), [Render](https://securevault-mttw.onrender.com/health) | HTTPS 200 en ambos, certificados validados por curl. Render respondió `{"status":"ok"}`. Las solicitudes HTTP recibieron 308 en Vercel y 301 en Render hacia HTTPS. |
| Navegación | Chrome de escritorio y móvil | Pantalla pública sin desbordamiento horizontal en 1440×900 y 390×844. El acceso directo a `/app/notas` sin sesión llevó a inicio de sesión. |
| RF-01, RF-02 | API pública a través de Vercel | Registro 201 para dos cuentas sintéticas, login 200 y lectura posterior de sesión válida. Cierre 204 y rechazo 401 de la sesión revocada. La expiración se verificó en PostgreSQL aislado. |
| RF-04 | API pública con dos cuentas | Alta 201, lectura, búsqueda, edición y eliminación 204. Consultar, editar y borrar desde la otra cuenta devolvieron 404. La nota de prueba se eliminó y las sesiones se cerraron. Las cuentas sintéticas registradas permanecen en la base. |
| RF-05 | API pública | Actualización de teléfono ficticio con contraseña vigente. Perfil devolvió únicamente las últimas cuatro cifras del teléfono. |
| RF-03, RF-07 | Público y PostgreSQL aislado | Usuario común recibió 403 en la ruta administrativa pública. En la suite aislada se comprobaron acceso con rol admin, cambio de rol, protección del último admin, bitácora y alerta. Administración positiva en producción pendiente. |
| RF-06 | Público y PostgreSQL aislado | **Verificado manualmente en producción por el propietario.** Solicitó el correo desde el frontend público, lo recibió, abrió el enlace, cambió la contraseña e inició sesión con la nueva. La cuenta siguió activa y conservó «Prueba de producción». La suite aislada verificó expiración, consumo atómico concurrente, uso único y revocación de sesiones. La prueba de transporte simula la respuesta de Brevo. El 503 del 26 de noviembre queda como antecedente. |
| Origen y CSRF | API y sonda | Render devolvió el origen exacto de Vercel y omitió el encabezado CORS para el origen de prueba ajeno. Mutaciones sin CSRF o con origen ajeno devolvieron 403. Sin sesión, las rutas privadas devolvieron 401. |
| Cookies | Respuestas de la API pública | Cookies de CSRF y sesión con prefijo `__Host-`, HttpOnly, Secure, SameSite=Strict y Path=/, sin divulgar valores. |
| Cabeceras | GET de portada y de `/health` | Ambas respuestas incluyeron CSP, HSTS de 31 536 000 segundos, X-Content-Type-Options, X-Frame-Options y Referrer-Policy. CSP en Vercel restringe scripts a su propio origen y deniega incrustación. Permissions-Policy no apareció en las dos respuestas. |
| Pooler y esquema | Supabase SecureVault mediante `pg` | `db:check` verificó `SELECT 1`, proyecto independiente de SecureVault, TLS 1.3 autorizado con CA configurada y rol limitado. |
| Cifrado remoto y RLS | Transacción sintética revertida | 6 tablas con RLS, 13 políticas y 0 tablas con FORCE RLS. El rol no tiene BYPASSRLS, SUPERUSER, CREATEROLE, CREATEDB, REPLICATION o CREATE en el esquema; la bitácora carece de permisos de modificación y borrado para ese rol. Un segundo usuario recibió 0 filas al consultar la nota. Se recuperaron en memoria los campos sintéticos tras comprobar los sobres cifrados de título, cuerpo y teléfono, y el prefijo Argon2id del hash persistido. Se verificó la reversión. |
| Render Free | Sonda pública | Muestra de 0,255 s hasta el primer byte después de otras solicitudes. Arranque en frío sin corroborar. Para medirlo, dejar 15 minutos sin peticiones, corroborar el descanso en Events/Logs y cruzar la primera solicitud después de la espera con la salida del proceso. [Render Free](https://render.com/docs/free) |
| Regresión | Entorno local | 27 pruebas del backend con PostgreSQL aislado y una prueba del proxy. ESLint y build aprobados. `npm audit` devolvió cero vulnerabilidades en ambos paquetes. |
| Historial y entornos | Git y Gitleaks | Gitleaks sin hallazgos en los 11 commits anteriores al cierre documental. Los archivos locales de entorno están ignorados y no hay historial para `.env`, `.env.local` y `.env.migration`. |
| CI base | Historial de GitHub | Los trabajos npm backend, npm frontend y secrets pasaron en `5b591aa`. [GitHub Actions](https://github.com/josuedjcruz91/SecureVault/actions/runs/45775824203) |

El proxy de Vercel toma el destino y el secreto compartido del entorno de la función. El flujo público autenticado demuestra que los valores operativos eran compatibles en ambos servidores. Los valores privados del panel de Render no se inspeccionaron. La credencial de migración, las llaves del backend y el secreto compartido están fuera del código cliente y de los archivos versionados según revisión de configuración, compilación y Git. La comparación local de los artefactos de Vite no encontró nombres de variables privadas ni coincidencias con los valores locales que se comprobaron.

## Salida saneada de la comprobación en Supabase

```json
{"tls":"TLSv1.3","verified":true,"role":"securevault_app","role_restricted":true,"no_schema_create":true,"audit_append_only":true,"rls":6,"force_rls":0,"policies":13,"argon2id":true,"ciphertext":["note_title","note_body","phone"],"restoredInMemory":true,"crossAccountRows":0,"rollbackVerified":true}
```

## Herramientas externas

- **SecurityHeaders:** la consulta con resultados ocultos devolvió HTTP 403 y Chrome mostró el desafío del proveedor. Se conservaron resultados directos por HTTP. Calificación externa pendiente.
- **SSL Labs:** evaluaciones ocultas completadas. Vercel obtuvo A+ y A en sus dos endpoints el 26 de noviembre a las 02:14 CST. Render obtuvo A+ y A+ a las 02:17 CST. Son notas por endpoint del proveedor. [Informe de Vercel](https://www.ssllabs.com/ssltest/analyze.html?d=securevault-ashy.vercel.app&hideResults=on) · [Informe de Render](https://www.ssllabs.com/ssltest/analyze.html?d=securevault-mttw.onrender.com&hideResults=on)
- **OWASP ZAP Baseline:** pendiente. El entorno no tenía Docker ni el escáner Baseline disponible; el único Java instalado era 8. [Documentación de ZAP](https://www.zaproxy.org/docs/docker/baseline-scan/)

[Informe de seguridad](../security/informe-final.md) · [Registro de incidentes](incidentes.md) · [Checklist del laboratorio](../evaluation/checklist.md)

## Evidencia de cierre de RF-06

La confirmación del propietario se registró el 28 de noviembre de 2026. Informó remitente verificado, clave limitada a correos transaccionales y ambas variables configuradas en Render. Informó también un despliegue exitoso de 20,5 s. Esa duración corresponde al despliegue observado. La fecha exacta y la revisión de ese despliegue no se suministraron. El registro narrativo es la evidencia disponible de la recepción y del recorrido completo. [Integración y alcance](../architecture/brevo.md)
