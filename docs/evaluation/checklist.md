# Checklist de la rúbrica del laboratorio

Contrastado con las secciones 2–10 dla guía original *Laboratorio_NodeJS_OWASP_Deploy (1).pdf*, páginas 1 a 9 según su numeración interna. Los puntos indican el peso publicado, sin asignar una nota.

| Criterio | Peso | Estado comprobado y punto pendiente |
| --- | ---: | --- |
| Deep Research | 10 | PDF de tres páginas con las diez preguntas, tres proveedores, arquitectura, plan y fuentes. El momento de entrega original se verifica con el docente. |
| Funcionalidad RF-01 a RF-08 | 10 | RF-01, RF-02, RF-04, RF-05 y RF-08 verificados en producción. RF-03 y RF-07 con denegación pública y camino positivo en local. RF-06 verificado manualmente de extremo a extremo en producción por el propietario. Expiración, consumo único concurrente y revocación cubiertos por pruebas aisladas. |
| OWASP Top 10:2025 | 30 | Matriz de diez categorías con criterios y referencias. Pendientes la calificación SecurityHeaders, ZAP Baseline y la evidencia específica de inyección en producción y evidencia pública de fuerza bruta solicitadas en la fase de verificación. SSL Labs completado para ambos dominios. Validación estática y pruebas aisladas acompañan la evidencia de inyección y bloqueo de login. |
| Hash y cifrado | 20 | Argon2id, cifrado autenticado de notas y teléfono, huellas para tokens y plan de recuperación y rotación. El formato de llaves versionadas está implementado. |
| Despliegue | 20 | Vercel y Render responden por HTTPS, la DB verifica TLS y rol limitado, y la guía documenta despliegue manual posterior a CI. Reinicio por fallo y arranque en frío pendientes de corroboración. |
| Informe y demostración | 10 | Informe, evidencia, incidentes y guion de 10 minutos listos. Demostración presencial o grabación, permisos del docente y entrega de credenciales por canal privado pendientes. |

## Lista de la sección 10

- [x] Archivos de entorno excluidos del historial inspeccionado.
- [x] npm audit sin vulnerabilidades altas ni críticas.
- [x] La segunda cuenta no vio, editó ni borró notas de la primera.
- [x] Almacenamiento de contraseña con Argon2id y de notas con cifrado autenticado.
- [x] Redirección a HTTPS y cookies de autenticación con HttpOnly, Secure y SameSite.
- [x] Respuestas genéricas y diagnósticos seguros verificados en la suite aislada.
- [x] Login con 429 y bloqueo progresivo verificados en la suite aislada.
- [x] Redacción estructurada e historial sin secretos detectados. Muestreo del panel privado de logs de producción pendiente.
- [x] README reproducible y guía de despliegue enlazada.

## Entrega al docente

- [x] Repositorio privado, URL pública y documentos de diseño disponibles.
- [ ] Confirmar integrantes y atribución requerida con el equipo. Conservar el historial real.
- [ ] Conceder acceso al repositorio al docente y compartir credenciales sintéticas de usuario y admin por el canal privado acordado.
- [ ] Confirmar el acceso durante el periodo de evaluación y presentar o grabar la demostración.
- [x] Registrar la confirmación manual del propietario sobre entrega y recuperación en producción con remitente verificado.
- [ ] Corroborar arranque en frío, reinicio administrado y muestreo de logs privados si el docente exige evidencia directa.
- [ ] Incorporar los resultados externos pendientes informados en la validación final.

Gitleaks se ejecuta en CI y el cifrado versiona las llaves. MFA, contenedor no root y alertas externas no se acreditan como bonificaciones.

[Investigación](../research/despliegue-produccion.pdf) · [Matriz RF y OWASP](../security/trazabilidad.md) · [Evidencia](../evidence/validacion-final.md) · [Guion](guion.md)
