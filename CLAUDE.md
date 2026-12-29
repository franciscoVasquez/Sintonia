# Sintonía — contexto para Claude Code

App web para parejas (rituales, ruleta Verdad/Reto por elementos, respiración guiada, matriz de deseos
con coincidencias secretas, bóveda, mazos programados). Basada en `docs/concepto-original.pdf`.
Contenido para adultos que participan voluntariamente: tono sensual y elegante, nunca explícito.

## Stack y comandos
- Vite + React + TypeScript, sin router (pestañas en `App.tsx`). Tests con Vitest.
- `npm run dev` · `npx vitest run` · `npm run build` (sale a `dist/`, `base: './'`).
- Deploy: push a `main` → `.github/workflows/deploy-pages.yml` (tests + build + GitHub Pages).
- Web publicada: https://franciscovasquez.github.io/Sintonia/

## Estructura
- `src/content/` catálogo (datos, no UI). Añadir contenido aquí.
- `src/logic/rules.ts` reglas puras: `parity()` (manda el nivel más bajo; 5+5 = Sintonía Alta),
  `deepUnlocked()` (fin de semana o 2 pasos de preparación), `matches()` (solo Sí/Curioso en ambos).
  Deben seguir siendo puras: se reutilizarán en las Lambdas.
- `src/logic/vault.ts` cifrado con PIN (PBKDF2 + AES-GCM) de las respuestas de la Matriz.
- `src/store/` capa de datos: `LocalStore` (localStorage, prefijo `sintonia:`) hoy; `ApiStore` si hay `VITE_API_URL`.
  Las pantallas solo usan `usePersisted(key, initial)`: no acceder a localStorage directamente.
- `docs/aws-migracion.md` plan de backend.

## Reglas del proyecto
- Privacidad: los «No» de la Matriz nunca se persisten en claro ni se revelan; solo se guarda la lista de coincidencias.
- No borrar ni renombrar claves de almacenamiento existentes sin migración (hay datos reales en móviles).
- Git: el repo es SHA-1. No crear repos/clones con `--object-format=sha256` (ya rompió GitHub Actions una vez).
- Commits como Francisco Javier Vasquez Hernandez <Francisco.vasquez.h@gmail.com>.

## Siguiente paso (pendiente)
Backend en AWS manteniendo la web en GitHub Pages, para usar la app en dos móviles:
Cognito + API Gateway (HTTP API) + Lambda + DynamoDB (single-table) + EventBridge Scheduler, con Terraform en `infra/`.
Decidido: región `eu-south-2` y backend en TypeScript (`backend/`, esbuild → `backend/dist/`).
Hecho y desplegado (cuenta 854907117229, Terraform bloqueado a ella): DynamoDB, Cognito con login propio
(managed login en español, `infra/branding.tf`), HTTP API + JWT, Lambda `/kv/{key}`, presupuesto `sintonia-monthly`.
Estado de Terraform en S3 (`sintonia-tfstate-854907117229`). Frontend con login Cognito (`src/auth/`) y subida
única de datos locales; variables `VITE_*` como variables del repo de GitHub. Usuarios: los dos de la pareja.
Pareja (desplegado en AWS): emparejamiento por código (`POST /couples`,
`POST /couples/join`, `GET /couple`) y datos compartidos en `/couple/kv/{key}`; las claves de `SHARED_KEYS`
(`src/store/store.ts`) van a COUPLE#<id> cuando hay pareja. Pantalla `src/auth/Pairing.tsx`.
Matriz en servidor (desplegado): con pareja, cada uno envía solo sus Sí/Curioso a `PUT /couple/matrix`
(los «No» no salen del móvil); el servidor guarda esa lista en USER#<sub> MATRIX y escribe solo la intersección
en la clave compartida `matches`. Respuestas completas cifradas con PIN en la clave privada `matrix-mine`.
Avisos push de los mazos (`backend/src/push*.ts`, `src/push/`, `infra/push.tf`): Web Push con VAPID; la Lambda
crea las claves en SSM SecureString `/sintonia/vapid` (no en git ni en el estado) y el frontend pide la pública a
`GET /push/key`. «Activar avisos» en Más › Mazos → `PUT/DELETE /me/push` (USER#<sub> PUSH, hasta 5 dispositivos;
en iPhone solo con la PWA instalada). Al crear/borrar una tarjeta → `POST/DELETE /couple/cards/{id}/schedule`:
schedule `at(...)` de un solo uso en `sintonia-cards` que invoca la misma Lambda (evento `card-release`); esta
relee `cards` (si se borró o ya se vio, no avisa) y manda «Tienes una sorpresa de <nombre>» al otro miembro,
nunca el texto. 404/410 borran la suscripción. `public/sw.js` maneja `push` y `notificationclick` (abre «Hoy»).
Falta: notas por geolocalización y salir de una pareja.
Costes: sin alarmas de CloudWatch (la cuenta ya está cerca del límite gratuito de 10); alerta de coste con
AWS Budgets sin acciones; logs de Lambda con retención de 14 días; todo etiquetado `project=sintonia`.
