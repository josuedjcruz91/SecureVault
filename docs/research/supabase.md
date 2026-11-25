# PostgreSQL en Supabase

Fuentes oficiales consultadas el 25 de noviembre de 2026.

- Para Express persistente, usar conexión directa cuando exista acceso IPv6 o soporte IPv4 dedicado. En una red solo IPv4 usar Supavisor compartido en modo sesión, puerto 5432. El modo transacción en 6543 está orientado a conexiones efímeras y el pooler compartido tiene restricciones para sentencias preparadas. El límite inicial de `pg.Pool` es 5 por instancia de Express. Dimensionar contra la cuota del proyecto y el máximo de réplicas. [Conexión a PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres)
- Habilitar la exigencia de TLS en Supabase. El pool de Node exige TLS y valida la cadena y el nombre del servidor. Usar la CA adecuada al endpoint si se requiere. La URL se descompone antes de pasar los valores a `pg` para que parámetros del DSN no sustituyan la configuración TLS. [TLS en Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres#ssl) · [TLS en node-postgres](https://node-postgres.com/features/ssl)
- El esquema `vault` debe quedar fuera de la Data API y sin grants para `anon` o `authenticated`. Desactivar Data API si el proyecto independiente prescinde de ella. Mantener dos credenciales propias de SecureVault, una para migraciones y otra de mínimo privilegio para Express. Con Supavisor, verificar el usuario del rol con sufijo del proyecto. [Configuración de Data API](https://supabase.com/docs/guides/api/securing-your-api)

## Comprobación de fase 2

La URL local coincidió con el formato de Session pooler, puerto 5432, base postgres y sufijo del proyecto esperado. Al usar la cadena de CA integrada de Node.js, la verificación del certificado falló con SELF_SIGNED_CERT_IN_CHAIN antes de enviar consultas. Obtener la CA oficial del proyecto desde Database Settings → SSL Configuration → Download Certificate. Las opciones SSL de la URI se rechazan antes de construir el pool. [TLS de Supabase](https://supabase.com/docs/guides/platform/ssl-enforcement) · [TLS en pg](https://node-postgres.com/features/ssl)
