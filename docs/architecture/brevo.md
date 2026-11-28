# Correo transaccional con Brevo

Express envía el mensaje de recuperación mediante `POST https://api.brevo.com/v3/smtp/email`. Render inyecta `BREVO_API_KEY` para la autenticación de servidor y `BREVO_FROM` para identificar el remitente verificado. El transporte HTTPS permite operar en Render Free, que bloquea los puertos SMTP habituales. El backend guarda una huella del token con caducidad y envía el enlace al titular de la cuenta. [Implementación](../../backend/src/services/mail.js) · [API de Brevo](https://developers.brevo.com/reference/send-transac-email) · [Render Free](https://render.com/docs/free)

## Mínimo privilegio

El propietario confirmó que la clave configurada tiene alcance exclusivo de correos transaccionales. La clave queda en el entorno del backend. El frontend consume la API de SecureVault y no necesita credenciales de Brevo. El alcance limita las operaciones disponibles ante una exposición, aunque un tercero con la clave todavía podría abusar del envío transaccional. La configuración se documenta mediante nombres de variables y confirmación del propietario.

## Entregabilidad

La verificación de un remitente gratuito comprueba el control de la dirección. La autenticación del dominio exige control de su DNS para configurar DKIM y DMARC. Brevo puede sustituir la dirección de origen por una compatible cuando se usa una dirección gratuita o un dominio sin autenticar. Los filtros del destinatario, los rebotes y las cuotas pueden afectar la entrega. La recepción confirmada acredita el buzón usado en esta prueba. La colocación en bandeja de entrada, la latencia de correo y la recepción en otros proveedores quedan sin medición. [Autenticación de dominio](https://help.brevo.com/hc/en-us/articles/12163873383186-Authenticate-your-domain-with-Brevo-Brevo-code-DKIM-DMARC) · [Requisitos de Gmail, Yahoo y Microsoft](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders)

[Confirmación manual en producción](../evidence/validacion-final.md#evidencia-de-cierre-de-rf-06) · [Prueba aislada con respuesta de Brevo simulada](../../backend/tests/mail.test.js)
