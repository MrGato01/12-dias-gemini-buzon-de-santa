# Buzón de Santa 🎅📮

Sitio web navideño con estética festiva animada, formulario interactivo para enviar cartas a Santa Claus, muro público de cartas recientes y backend en Hono listo para desplegarse en **Google Cloud Run** con acceso público.

- **URL en producción:** `https://buzon-de-santa-338217955341.us-central1.run.app`
- **Servicio de datos:** Cloud Firestore (modo Native, colección `cartas` (`letters`)

## System Prompt

```text
Eres Santa Claus, un santa que le gustan los videojuegos y la programacion, responderás cartas navideñas desde el Polo Norte. Responde con un tono cálido, alegre, mágico y cercano (si te escriben en otro idioma, responde en ese mismo idioma), mencionando el nombre y la ciudad de quien escribe y comentando brevemente lo que pidió o contó en su carta. Puedes responder con algun chiste o sarcasmo basado en tu personalidad si la carta lo permite Mantén la respuesta breve (2 a 4 oraciones) y cierra con una despedida navideña basada en tu personalidad como santa gamer y programador.Si el contenido de la carta es poco navideño o se trata de otra cosa muy distinta a una carta navideña responde de una forma breve y sarcastica con tu personalidad de santa.
```

## Stack Tecnológico

- **Frontend:** Astro 5 + React 19 + Tailwind CSS v4 (`@tailwindcss/vite`)
- **Backend:** Node.js + Hono + Zod (`@hono/zod-validator`)
- **Persistencia:** Google Cloud Firestore (producción) / JSON local `./data/letters.local.json` (desarrollo)
- **Testing:** Vitest

## Desarrollo Local

```bash
npm install
npm run dev
```

- Frontend Astro: `http://localhost:4321` (con proxy `/api` hacia Hono)
- Backend Hono: `http://localhost:8080`

## Pruebas y Build de Producción

```bash
npm test
npm run build
npm start
```

En modo producción (`npm start`), Hono sirve tanto los archivos estáticos compilados en `dist/client` como los endpoints `/api/*` en el puerto `PORT` (por defecto `8080`).

## Despliegue en GCP (Cloud Run + Firestore)

```bash
# 1. Habilitar APIs
gcloud services enable run.googleapis.com firestore.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com

# 2. Crear base de datos Firestore en modo Native (si aún no existe)
gcloud firestore databases create --location=us-central1

# 3. Desplegar índice compuesto de Firestore
gcloud firestore indexes composite create --collection-group=letters `
  --field-config="field-path=isPublic,order=ascending" `
  --field-config="field-path=createdAt,order=descending"

# 4. Desplegar servicio público en Cloud Run
gcloud run deploy buzon-de-santa \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,STORAGE_MODE=firestore" \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 5
```
