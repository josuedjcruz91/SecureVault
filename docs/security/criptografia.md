# Criptografía y gestión de llaves

- Contraseñas con Argon2id, memoria 19456 KiB, dos iteraciones, paralelismo 1 y sal independiente. La defensa adicional incluye límites, comprobación con un hash señuelo y bloqueo progresivo.
- AES-256-GCM con llave de 32 bytes, IV aleatorio de 12 bytes y etiqueta de autenticación de 16 bytes. El sobre incluye versión, IV, etiqueta y ciphertext. Los datos asociados vinculan versión, usuario, registro y campo para que mover un valor a otro contexto invalide su autenticación.
- Sesiones y recuperación parten de 32 bytes aleatorios. Sesiones almacenadas como HMAC-SHA256 con ámbito propio. Recuperación con huella SHA-256, 20 minutos de vigencia y consumo atómico de un solo uso. Cuotas mediante HMAC-SHA256 con un ámbito distinto al de las sesiones.
- El servidor administra las llaves y descifra en operaciones autorizadas. El alcance es cifrado en reposo de notas y teléfono.

## Respaldo y rotación

1. Guarda separadamente en un gestor de secretos cada llave activa y antigua junto con su versión. Prueba la restauración de un respaldo de base y las llaves en un entorno aislado.
2. Genera una nueva llave aleatoria de 32 bytes y asígnale una versión libre de 1 a 255. Pasa la llave previa a DATA_ENCRYPTION_PREVIOUS_KEYS en formato versión:llave. Configura la nueva DATA_ENCRYPTION_KEY y DATA_ENCRYPTION_KEY_VERSION. Distribuye primero la compatibilidad de lectura a todas las réplicas antes de habilitar escrituras con una versión nueva.
3. Las escrituras siguientes usan la nueva llave y las lecturas reconocen ambas versiones. Una migración de mantenimiento revisada puede recorrer cada valor antiguo, autenticarlo con sus datos asociados originales y volver a cifrar con el contexto idéntico y versión nueva. Hazlo por lotes y evita sobrescribir filas cambiadas concurrentemente.
4. Verifica que no queden filas con la versión retirada antes de eliminar esa llave del entorno de ejecución. Conserva la llave anterior en custodia mientras haya respaldos que la necesiten. Una llave perdida deja irrecuperables los valores que dependen de ella.
5. Rotar SESSION_SECRET cierra las sesiones activas y reinicia la asociación de ventanas de cuota. Rotar PROXY_SHARED_SECRET requiere actualizar Vercel y Render coordinadamente; probar el proxy tras la rotación.
