# Modelo de datos de SecureVault

La migración define el esquema privado securevault. Las filas se relacionan por UUID y las fechas se almacenan como timestamptz.

| Tabla | Campos e integridad | Acceso de aplicación |
| --- | --- | --- |
| users | Correo canónico único; hash Argon2id; rol user o admin; estado y contador de intentos; teléfono cifrado opcional. | Registro con rol user por defecto, lectura acotada por actor/correo/operación administrativa y actualización limitada a columnas necesarias. |
| notes | FK al dueño con cascada, UUID, título y cuerpo cifrados, fechas con validación. | RLS por dueño para todos los comandos y predicado de propiedad explícito en el backend. Índice de dueño, modificación e identificador. |
| sessions | Huella HMAC única de 32 bytes, FK al usuario, caducidad absoluta. | Búsqueda por huella, inserción y revocación por usuario. Índices de usuario y caducidad. |
| password_reset_tokens | Huella SHA-256 única, FK al usuario, vencimiento y marca de consumo. | Búsqueda por huella; emisión y consumo dentro de transacciones. Índices de usuario y caducidad. |
| security_events | Tipos permitidos, hora, actor y cuenta afectada opcionales mediante FK con SET NULL. | Aplicación agrega eventos, conserva los existentes y lee eventos propios o mediante ruta administrativa. Índices de tipo/fecha, fecha y ambas FK. |
| rate_limits | Clave compuesta de huella HMAC y ventana, contador positivo. | Cuotas distribuidas sobre identificadores seudonimizados y limpieza de ventanas antiguas. |
| schema_migrations | Nombre, checksum SHA-256 y fecha. Creada por el ejecutor de migraciones. | Reservada al propietario del esquema. |

El rol securevault_app carece de propiedad, creación de esquemas, creación de tablas permanentes, administración de roles y bypass de RLS. La migración comprueba permisos efectivos y evita modificar los grants de plataforma. PostgreSQL concede TEMP a PUBLIC en Supabase. Revocar ese grant global puede afectar servicios gestionados, por lo que se conserva y se registra como limitación. [Permisos heredados de PUBLIC en Supabase](https://supabase.com/kb/troubleshooting/custom-role-inherits-privileges-that-were-not-explicitly-granted-ddaa1c)

El backend establece securevault.actor y otros valores de búsqueda con set_config y alcance transaccional en el mismo cliente. Los valores quedan fuera del alcance del cliente web. La RLS reduce el impacto de errores de filtrado de la API. Un atacante con la credencial SQL compartida podría establecer su propio contexto; proteger esa credencial y parametrizar las consultas sigue siendo indispensable.

La función change_role es la única vía de escritura de roles disponible para la aplicación. Vive en el esquema privado, fija search_path a pg_catalog, valida el actor contra la tabla de usuarios, serializa cambios, preserva el último administrador activo y registra el evento en la misma transacción.
