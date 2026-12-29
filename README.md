# Sintonía

App web (PWA-ready) de conexión tántrica e intimidad para parejas, basada en el documento
*Guía de Arquitectura y Espacio de Trabajo: App de Conexión Tántrica e Intimidad*.

> Contenido para adultos que participan de forma voluntaria. Todo es opcional y cualquiera puede parar en cualquier momento.

## Qué incluye el MVP (fase 1 · GitHub Pages)

| Módulo del documento | Pantalla | Estado |
|---|---|---|
| Rituales diarios + arco semanal (lun–mar / mié–jue / vie–sáb) | **Hoy** | ✅ |
| Deslizador de anticipación + Algoritmo de Paridad + Modo Sintonía Alta | Hoy / Ruleta | ✅ |
| Bloqueos temporales y Pausa Tántrica | Hoy / Ruleta | ✅ |
| Ruleta de Energía y Elementos (Verdad / Reto Tierra-Fuego-Agua) | **Ruleta** | ✅ |
| Trucos nocturnos: respiración sincronizada (3 min) y Tacto del Templo (10 min) | **Noche** | ✅ |
| Matriz de deseos con lista ciega Sí / No / Curioso y revelación estricta | **Deseos** | ✅ (cifrado con PIN) |
| Mapa de amor (5 sentidos) + Bóveda secreta + lista de deseos | Más › Bóveda | ✅ |
| Creador de mazos / mensajes programados | Más › Mazos | ✅ (local) |
| Generador de citas + ruleta de roles | Más › Citas | ✅ |
| Recetas sensoriales | Más › Recetas | ✅ |
| Notas por geolocalización, push, dos dispositivos, sincronización háptica, cajas misteriosas | — | ⏳ Fase 2 (AWS) |

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173
npx vitest run     # tests de reglas (paridad, bloqueos, coincidencias)
npm run build      # genera dist/
```

## Instalar en el móvil (PWA)

Abre https://franciscovasquez.github.io/Sintonia/ y:
- **Android (Chrome):** menú ⋮ › *Instalar aplicación* (o *Añadir a pantalla de inicio*).
- **iPhone (Safari):** botón Compartir › *Añadir a pantalla de inicio*.

Se abre a pantalla completa con su icono y funciona sin conexión con la última versión descargada.
`public/sw.js` nunca guarda en caché la API ni el login de Cognito. Para forzar que los móviles
descarguen todo de nuevo tras un cambio grande, sube `VERSION` en `public/sw.js`.

## Publicar en GitHub Pages

1. Crea el repo en GitHub y sube este proyecto a `main`.
2. *Settings › Pages › Build and deployment › Source*: **GitHub Actions**.
3. Cada push a `main` ejecuta `.github/workflows/deploy-pages.yml` (tests + build + deploy).

`vite.config.ts` usa `base: './'`, así que funciona en `https://<usuario>.github.io/<repo>/` sin tocar nada.

## Estructura

```
src/
  content/   catálogo de rituales, retos, ideas, recetas (datos, no UI)
  logic/     reglas puras: paridad, bloqueos, coincidencias, cifrado con PIN
  store/     capa de datos intercambiable: LocalStore (hoy) / ApiStore (AWS)
  screens/   Hoy, Ruleta, Noche, Deseos, Más
docs/        arquitectura y plan de migración a AWS
```

## Privacidad en la fase 1

Todo vive en `localStorage` del dispositivo. Las respuestas de la Matriz se cifran con el PIN de cada
miembro (PBKDF2 + AES-GCM) y solo se guarda la lista de coincidencias, nunca los «No».
Al ser un solo dispositivo compartido, la revelación requiere ambos PIN. La versión con dos
dispositivos y matching en servidor llega con AWS — ver [`docs/aws-migracion.md`](docs/aws-migracion.md).
