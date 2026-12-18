# Plan de migración a AWS

Objetivo: pasar de una app de un solo dispositivo (GitHub Pages + `localStorage`) a una app de
**dos dispositivos sincronizados** con el motor de coincidencias ejecutándose en servidor.

## Por qué hace falta backend

Las funciones clave del documento no se pueden hacer bien en estático:

- **Motor de coincidencias secretas**: con dos móviles, si las respuestas viajan al otro dispositivo
  para compararlas, el otro podría leerlas. El matching tiene que hacerse en servidor y devolver
  solo las coincidencias.
- **Mazos programados / notas por geolocalización**: necesitan push y planificación.
- **Sincronización de pareja**: niveles de anticipación, progreso semanal y bóveda compartida.

## Arquitectura objetivo (serverless, coste ~0 € en volumen bajo)

```
CloudFront ──► S3 (dist/ de Vite)              ← frontend (mismo build que hoy)
     │
     └─► API Gateway (HTTP API) ──► Lambda (Node/TS o .NET 8)
                 │                        │
            Cognito (JWT)            DynamoDB (single-table)
                                          │
                       EventBridge Scheduler ──► Lambda ──► push (Web Push / SNS / Pinpoint)
```

### Modelo DynamoDB (single-table)

| PK | SK | Datos |
|---|---|---|
| `COUPLE#<id>` | `META` | miembros, fecha de alta, código de invitación |
| `COUPLE#<id>` | `LEVEL#<userId>#<fecha>` | nivel de anticipación del día |
| `COUPLE#<id>` | `PREP#<semana>` | pasos de preparación completados |
| `USER#<userId>` | `PREF#<itemId>` | rating `yes/no/curious` (nunca legible por la pareja) |
| `COUPLE#<id>` | `MATCH#<itemId>` | coincidencia revelada |
| `COUPLE#<id>` | `CARD#<releaseAt>#<id>` | reto/nota programada (+ geocerca opcional) |
| `USER#<userId>` | `VAULT` | bóveda y mapa de amor |

### Endpoints

| Método | Ruta | Notas |
|---|---|---|
| POST | `/couples` · `/couples/join` | crear pareja / unirse con código |
| PUT | `/me/levels` | devuelve `parity()` calculada en servidor |
| PUT | `/me/preferences` | guarda ratings y recalcula `matches()` |
| GET | `/couple/matches` | solo coincidencias |
| POST | `/couple/cards` | programa en EventBridge Scheduler |
| GET/PUT | `/kv/{key}` | compatibilidad con `ApiStore` durante la transición |

Las funciones de `src/logic/rules.ts` son puras y se pueden importar tal cual en las Lambdas (si
se eligen en TypeScript), o portarse 1:1 a C#.

## Pasos de migración

1. **Infra como código** en `infra/` (Terraform): S3 + CloudFront con OAC, Cognito, HTTP API, Lambdas, DynamoDB, Scheduler.
2. **Frontend a S3/CloudFront**: workflow nuevo con OIDC de GitHub → `aws s3 sync dist/` + invalidación. GitHub Pages puede seguir como entorno de preview.
3. **Autenticación**: Cognito Hosted UI o Amplify Auth; rellenar el `token()` de `ApiStore`.
4. **Activar `VITE_API_URL`** en el build → la app pasa de `LocalStore` a `ApiStore` sin tocar pantallas.
5. **Migrar datos locales**: botón «Subir mis datos» que lee `localStorage` y hace `PUT` (las respuestas cifradas de la Matriz se descifran con el PIN y se envían una vez).
6. **Push y geolocalización**: Web Push con service worker + geocercas (Amazon Location Service) para las notas por lugar.

## Seguridad y privacidad

- Ratings de la Matriz solo accesibles por su dueño (autorización por `sub` de Cognito en la Lambda).
- Cifrado en reposo (DynamoDB/KMS) y TLS; nada sensible en logs.
- Borrado total de cuenta y de pareja (derecho de supresión RGPD); datos alojados en `eu-west-1`/`eu-south-2`.
- Contenido íntimo → `noindex`, sin analítica de terceros por defecto.
