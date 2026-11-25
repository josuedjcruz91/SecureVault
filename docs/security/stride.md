# Modelo de amenazas STRIDE

Activos principales: credenciales, sesiones, notas, teléfono, tokens de recuperación, llaves, rol de aplicación y bitácora. Fronteras detalladas en el [flujo de datos](../architecture/flujo.md).

| Amenaza | Escenario | Mitigaciones y evidencia |
| --- | --- | --- |
| Suplantación | Credenciales adivinadas, cookie reutilizada, IP de proxy impostada. | Argon2id, cuotas y bloqueo; renovación y revocación; cookies HttpOnly, CSRF y origen exacto. En producción, proxy autenticado e IP del encabezado del proveedor. |
| Manipulación | Cambiar dueño, reubicar ciphertext o usar dos veces un enlace de recuperación. | Zod con campos cerrados, ACL y RLS, AAD, verificación de tag y consumo atómico probado. |
| Repudio | Borrar una bitácora o desactivar al último administrador. | Grants de inserción sin update/delete y operación serializada de roles; eventos JSON y bitácora transaccional. |
| Divulgación | Un usuario lee notas ajenas; se fuga una URL por métricas o logs. | Autorización de propiedad, separación administrativa, ausencia de datos sensibles en logs, RLS, HTTPS y TLS verificado con CA. |
| Denegación de servicio | Sobrepasar cuota de notas, agotar Argon2 o saturar conexiones. | Límites de tamaño, serialización de la cuota por cuenta, cuotas distribuidas, límites temporales y del pool. |
| Elevación de privilegios | Autoasignación de admin, credenciales SQL con permisos DDL, API administrativa directa. | Registro asigna user, saldo mínimo de administradores, rol SQL separado, RLS y autorización servidor; proxy productivo exige secreto. |

## Riesgos residuales

- El control de RLS confía en Express como emisor del contexto. Una intrusión en el proceso o una credencial SQL robada puede superar esa defensa. El servidor y las copias de llaves requieren controles operativos.
- Sin un proveedor SMTP configurado, la recuperación queda deshabilitada. La entrega es asíncrona dentro del proceso y puede perderse si reinicia; el usuario puede solicitar un enlace nuevo. Las alertas se registran en la bitácora y Pino; falta un destino operativo de alertas.
- La sesión caduca a las 12 horas. Las filas expiradas no otorgan acceso, pero requieren una política de purga por el operador. El alcance incluye registro con correo único; la verificación de propiedad del correo queda para una evolución del producto.
- Los permisos heredados de PUBLIC de Supabase requieren inspección con el rol real. Las tablas temporales de sesión siguen permitidas por la plataforma.
- No se ha ejecutado una auditoría de internet ni una certificación de conformidad. Las pruebas locales cubren los controles indicados en la matriz y deben repetirse tras configurar producción.
