# Flujo de datos

~~~mermaid
flowchart LR
  browser["Navegador"]
  subgraph edge["Origen web"]
    spa["Interfaz React"]
    proxy["Proxy /api de Vite o Vercel"]
  end
  subgraph service["Backend"]
    api["Express"]
    keys["Llaves del entorno"]
  end
  subgraph database["Supabase SecureVault"]
    pooler["Supavisor Session"]
    tables[("Esquema privado securevault")]
  end
  mail["Proveedor SMTP"]
  usermail["Buzón del usuario"]

  browser -->|"HTTPS en producción"| spa
  browser -->|"Cookie y CSRF"| proxy
  proxy -->|"HTTPS y autenticación del proxy en producción"| api
  keys -->|"AES y HMAC"| api
  api -->|"SQL parametrizado y TLS verificado"| pooler
  pooler --> tables
  api -->|"Correo de recuperación por TLS"| mail
  mail -->|"Enlace con token en fragmento"| usermail
  usermail --> browser
~~~

Las fronteras principales son navegador a origen web, origen web a Render, Render a PostgreSQL y entrega al correo. Las notas y el teléfono salen descifrados únicamente en las respuestas propias que los requieren. El perfil solo devuelve los últimos cuatro dígitos del teléfono. El servidor procesa el token de recuperación en el cuerpo JSON. El fragmento del enlace no se transmite en la solicitud inicial de la página.
