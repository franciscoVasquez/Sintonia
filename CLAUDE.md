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
Hecho: Terraform base en `infra/` (DynamoDB, Cognito, HTTP API + JWT, Lambda `/kv/{key}`, Budgets);
sin aplicar todavía. Falta: aplicar, login Cognito en el frontend (`token()` de `ApiStore`), `VITE_API_URL`.
Costes: sin alarmas de CloudWatch (la cuenta ya está cerca del límite gratuito de 10); alerta de coste con
AWS Budgets sin acciones; logs de Lambda con retención de 14 días; todo etiquetado `project=sintonia`.
