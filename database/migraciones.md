# Migraciones y rol de aplicación

## Preparación del proyecto

1. Abre el proyecto Supabase jrblpialcgmdicmlsnoj. Comprueba que su Data API esté desactivada y conserva securevault fuera de los esquemas expuestos.
2. Desde **Connect → Session pooler**, copia la URL de puerto 5432 en backend/.env. El usuario administrativo inicial es postgres seguido de un punto y la referencia del proyecto. Codifica la contraseña para URL y retira los parámetros de consulta, pues pg recibe TLS por separado.
3. En **Database Settings → SSL Configuration → Download Certificate**, descarga el certificado CA del proyecto. Pega su PEM en DATABASE_CA_CERT entre comillas dobles con secuencias literales \n para los saltos de línea. Si prefieres automatizar la incorporación desde un archivo, hazlo localmente sin imprimir la URL ni el contenido del entorno.
4. Ejecuta npm run db:check desde backend y confirma que la salida indica proyecto esperado, modo session, socket autorizado y base y rol verificados. La CA debe verificar también el hostname. [Conexión Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres) · [TLS de PostgreSQL](https://supabase.com/docs/guides/platform/ssl-enforcement)

## Aplicación

~~~
cd backend
npm run db:migrate
npm run db:check
~~~

El ejecutor valida la URL antes de conectar. Busca migraciones versionadas, serializa su aplicación con un bloqueo consultivo y controla checksums. El DDL y los registros se confirman en una transacción. La migración crea un rol inicialmente sin acceso por contraseña. Durante el bootstrap, el ejecutor genera la contraseña de aplicación, mantiene una entrada temporal en .env para permitir reintentos y envía un verificador SCRAM salado como parámetro. Si la configuración del servidor podría registrar ese parámetro y el rol no puede limitarlo, aborta la provisión. Comprueba conexión TLS con el rol limitado y sus permisos de creación antes de actualizar DATABASE_URL. Tras completar la verificación, vacía la entrada de provisión.

Antes de sustituir la URL inicial, conserva la credencial de mantenimiento en un gestor de secretos o en backend/.env.migration con permisos 600. El archivo .env.migration usa DATABASE_URL y, opcionalmente, DATABASE_CA_CERT. Está excluido de Git y se lee solo en las herramientas de mantenimiento. En ejecuciones posteriores db:migrate usa esa credencial únicamente para migrar. La API rechaza la URL administrativa.

Para crear el primer administrador, ejecuta npm run admin:create desde backend en una terminal interactiva con .env.migration disponible. El comando solicita la contraseña con entrada oculta, la verifica dos veces e impide repetir el bootstrap si existe un administrador activo. Después, los cambios de rol corresponden al panel administrativo.

En Supabase, tras aplicar, revisar los asesores del proyecto y los permisos efectivos del rol, la API de datos y la conectividad de Render. Antes de cambios de esquema sobre datos existentes, crear un respaldo verificable y ensayar la migración sobre datos sintéticos. Para evolucionar el esquema, agregar nuevas migraciones y mantener el contenido de las ya registradas.
