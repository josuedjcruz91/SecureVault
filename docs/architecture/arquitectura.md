# Arquitectura de SecureVault

React sirve la interfaz. El navegador usa exclusivamente /api en su propio origen con cookies HttpOnly. Vite reenvía a Express en desarrollo y una función de Vercel reenvía al origen HTTPS de Render en producción. Express se conecta a PostgreSQL mediante pg y Supavisor en modo sesión. Tanto el cliente web como sus rutas quedan fuera de la Data API de Supabase.

El backend verifica origen y token CSRF en mutaciones. Un middleware reconstruye la identidad desde el identificador de sesión firmado con HMAC, consulta el rol vigente y establece contexto PostgreSQL por transacción. El servidor cifra y descifra notas y teléfono. Las notas solo se devuelven a su dueño; las vistas administrativas consultan metadatos de usuarios y bitácora.

El pool admite cinco conexiones por instancia, espera hasta ocho segundos al conectar, cierra clientes inactivos a los diez segundos y recicla conexiones a los cinco minutos. Tiene límites de ejecución SQL de cinco segundos, de transacción inactiva de diez segundos y de consulta del cliente de siete segundos. La API limita JSON a 128 KiB. Registra eventos JSON sin los datos privados y mantiene la bitácora de seguridad en el mismo esquema privado.

La recuperación almacena una huella de un token de un solo uso. La entrega por SMTP o por HTTPS con Brevo ocurre desde el backend tras guardar la solicitud. Sin proveedor configurado, la ruta informa indisponibilidad en forma uniforme. La verificación HTTP de salud conserva una respuesta mínima. Express verifica el rol limitado y la disponibilidad del esquema antes de empezar a escuchar.

- [Flujo de datos](flujo.md)
- [Producción](produccion.md)
- [Modelo STRIDE](../security/stride.md)
