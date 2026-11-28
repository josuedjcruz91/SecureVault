# Demostración de SecureVault en 10 minutos

Preparar dos cuentas de usuario sintéticas y una nota desechable. Abrir el sitio en dos perfiles del navegador y mantener cerrados los paneles de secretos. Abrir la evidencia técnica y la ejecución de CI en pestañas separadas. Si se confirma un administrador de demostración, mostrar su panel sin datos reales y entregar su acceso por canal privado al docente.

| Tiempo | Mostrar y explicar |
| --- | --- |
| 00:00–01:00 | Abrir el frontend por HTTPS y mostrar la sonda pública. Presentar el recorrido navegador, Vercel, Render y Supabase. |
| 01:00–02:30 | Iniciar sesión con la cuenta A. Crear una nota sintética, encontrarla mediante búsqueda, editarla y recargar para comprobar persistencia. |
| 02:30–03:15 | Mostrar un teléfono de prueba enmascarado y las banderas de la cookie con el valor oculto. |
| 03:15–04:30 | Mostrar el control de acceso horizontal. La comparación registrada muestra que la cuenta A leyó su nota y que la misma nota resultó inaccesible a la cuenta B con 404. |
| 04:30–05:30 | Mostrar el control de privilegios. El acceso administrativo con una cuenta común se rechazó con 403. Mostrar la vista administrativa en un entorno aislado si falta una cuenta aprobada en producción. |
| 05:30–06:30 | Mostrar el control CSRF. La evidencia empareja una operación autorizada con una solicitud que carecía del token esperado y devolvió 403. Mostrar únicamente estados y banderas. |
| 06:30–07:30 | Cerrar la sesión y comprobar la vuelta a inicio de sesión. Mostrar la evidencia del rechazo 401 de la sesión revocada. Borrar la nota sintética desde la cuenta propietaria. |
| 07:30–08:45 | Mostrar el resultado de almacenamiento cifrado, el rol PostgreSQL, la matriz OWASP y CI. Explicar la diferencia entre Argon2id, AES-GCM y huellas de sesión. |
| 08:45–10:00 | Explicar dos incidentes, binding y origen del navegador. Mostrar el registro del propietario sobre recepción, cambio de contraseña, nuevo inicio de sesión y conservación de «Prueba de producción». Resumir las pruebas aisladas y señalar los escáneres pendientes. |

Los tres controles que deben quedar visibles son aislamiento de notas, autorización por rol y CSRF. Mantener la reproducción dentro de SecureVault con datos del equipo. El guion está preparado para que el equipo haga la presentación en vivo o la grabe.

Para RF-06, mostrar el registro saneado con la recepción confirmada. Mantener fuera de pantalla el buzón, la URL de recuperación, la contraseña y los paneles con credenciales.
