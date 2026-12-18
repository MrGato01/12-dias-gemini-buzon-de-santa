# Especificación Técnica y Funcional: Buzón de Santa 🎅📮

> **Estado:** Borrador inicial (Spec v1.0)  
> **Fecha:** Diciembre 2026  
> **Objetivo:** Aplicación web navideña pública ("Buzón de Santa") con estética festiva animada, formulario interactivo para enviar cartas a Santa Claus, muro de cartas recientes y backend persistente desplegado en **Google Cloud Run**.

---

## 1. Resumen Ejecutivo y Objetivos

El proyecto consiste en crear una experiencia web navideña pública donde cualquier visitante pueda redactar y enviar su carta a Santa Claus a través de un buzón animado, y explorar las cartas recientes enviadas por otras personas.

### Objetivos clave
- **Experiencia festiva memorable:** Interfaz inspirada en un buzón postal del Polo Norte con animaciones fluidas (nieve, luces, árbol de Navidad, Santa Claus, animación de envío al buzón).
- **Rendimiento estático + backend dinámico:** Páginas base pre-renderizadas estáticamente servidas junto a una API rápida en un único servicio de **Cloud Run** con acceso público.
- **Persistencia real y segura:** Almacenamiento duradero de cartas en **Cloud Firestore** (evitando pérdida de datos por la naturaleza efímera de los contenedores de Cloud Run), con protección anti-spam y moderación básica.
- **Código moderno y mantenible:** TypeScript estricto de extremo a extremo, **Tailwind CSS v4**, validación compartida con **Zod** y arquitectura limpia.

---

## 2. Stack Tecnológico Recomendado

| Capa | Tecnología | Justificación |
| :--- | :--- | :--- |
| **Frontend (Shell + SSG)** | **Astro 5** | Genera HTML estático ultrarrápido para la escena navideña, SEO y estructura principal, enviando cero JavaScript innecesario. |
| **Islas Interactivas** | **React 19** | Ideal para la interactividad rica del formulario con vista previa en vivo, animaciones de envío del buzón y el muro dinámico de cartas recientes. |
| **Estilos** | **Tailwind CSS v4** (`@tailwindcss/vite`) | Configuración CSS-first (`@theme`), variables CSS nativas para temas navideños, mejor rendimiento de compilación y utilidades modernas. |
| **Backend / API** | **Node.js 22 LTS + Hono** (TypeScript) | Framework web ultraligero, rápido en *cold starts* de Cloud Run, con soporte nativo para `serveStatic`, headers de seguridad y validación con Zod. |
| **Validación Compartida** | **Zod** | Esquemas compartidos entre frontend y backend para validar longitudes, tipos y sanitización de formularios. |
| **Base de Datos** | **Google Cloud Firestore** (Native Mode) | Serverless, capa gratuita generosa, sin necesidad de mantener instancias SQL encendidas ni conectores VPC, ideal para documentos de cartas y consultas ordenadas por fecha. |
| **Dev Local (DB Fallback)** | Archivo JSON local / Firestore Emulator | Permite desarrollar y probar localmente sin requerir credenciales de GCP activas. |
| **Infraestructura** | **Docker (multi-stage) + GCP Cloud Run** | Contenedor único que sirve el frontend estático compilado y la API `/api/*`, escalado automático a cero y acceso público HTTPS automático. |

> **Nota de arquitectura:** Aunque la parte visual se compila de forma estática (`astro build`), empaquetar los estáticos junto al servidor **Hono** dentro de Cloud Run elimina problemas de CORS, simplifica el despliegue a un solo comando/servicio y mantiene costos mínimos.

---

## 3. Arquitectura del Sistema

```mermaid
flowchart LR
    U["Usuario (Navegador)"] -->|HTTPS Público| CR["GCP Cloud Run (Contenedor Hono + Node 22)"]
    CR -->|"/ , /assets/*"| STATIC["Frontend Estático (Astro + React + Tailwind v4)"]
    CR -->|"/api/letters, /api/health"| API["API REST Hono + Zod + Rate Limiter"]
    API -->|Prod| FS[("Cloud Firestore")]
    API -->|Dev Local| LOCAL[("JSON Local / Emulator")]
```

### Flujo principal de usuario
1. El usuario accede a la URL pública de Cloud Run (`https://buzon-santa-xxxx.run.app`).
2. Cloud Run sirve el HTML estático pre-renderizado de Astro con la escena navideña (luces, nieve, árbol, buzón de Santa).
3. El cliente hidrata las islas React:
   - Carga inicial de cartas recientes vía `GET /api/letters` (mostrando skeleton festivo mientras responde).
   - Formulario interactivo conectado con vista previa del pergamino/sobre.
4. Al enviar el formulario:
   - Validación inmediata en cliente con Zod.
   - `POST /api/letters` valida en servidor, aplica filtro anti-spam/rate-limit y guarda en Firestore.
   - El frontend reproduce la animación de la carta entrando al buzón, muestra el sello postal del Polo Norte con su código de envío e inserta la nueva carta (si es pública) en el muro de cartas recientes.

---

## 4. Diseño Visual, UX y Efectos Navideños (Tailwind v4)

### 4.1 Identidad Visual y Tokens (`@theme` en Tailwind v4)
- **Paleta principal:**
  - Rojo Buzón / Carmesí Postal: `#B91C1C` / `#991B1B`
  - Verde Pino Nocturno: `#0F3D2E` / `#06281E`
  - Dorado Estrella / Lacre: `#F59E0B` / `#FBBF24`
  - Crema Pergamino: `#FFFBEB` / `#FEF3C7`
  - Cielo Invernal Nocturno (fondo): `#071324` -> `#0F2942`
- **Tipografía:**
  - Títulos festivos: *Mountains of Christmas* o *Playfair Display* (Google Fonts / self-hosted con `@fontsource`).
  - Texto de la carta (estilo manuscrito opcional en la tarjeta): *Caveat* o *Patrick Hand*.
  - UI / Formularios (legibilidad alta): *Plus Jakarta Sans* o *Inter*.

### 4.2 Escena y Animaciones Navideñas
Todas las animaciones deben respetar `@media (prefers-reduced-motion: reduce)` e incluir un botón accesible de **"Pausar efectos"** y **"Sonido (Muteado por defecto)"**.

1. **Guirnalda de luces navideñas (Header):** Fila superior de bombillas SVG/CSS con brillo alternado en rojo, dorado, verde y azul suave.
2. **Nevado ambiental:** Efecto de copos de nieve suaves (Canvas ligero de 60fps o capas CSS sin bloquear clics `pointer-events-none`).
3. **Santa Claus y Trineo:** Ilustración SVG animada de Santa con sus renos cruzando periódicamente el cielo nocturno en el fondo, más un detalle simpático de Santa asomándose cerca del buzón.
4. **Árbol de Navidad interactivo:** Árbol SVG decorado junto al buzón con estrella titilante; al hacer clic en las esferas o estrella puede emitir un destello dorado.
5. **Buzón de Santa (Elemento central):**
   - Diseño inspirado en un buzón rojo clásico con placas doradas ("NORTH POLE EXPRESS - SANTA MAIL") y nieve acumulada en la tapa.
   - **Animación de envío:** Al enviar la carta, el pergamino se pliega en un sobre con sello de lacre rojo, se desliza hacia la boca del buzón, la compuerta se abre/cierra con un rebote suave y salen chispas doradas.

---

## 5. Formulario de la Carta y Modelo de Datos

### 5.1 Campos del Formulario
#### Campos requeridos por el usuario
- **`authorName`** (Nombre de quien escribe): string, 2–50 caracteres.
- **`city`** (Ciudad): string, 2–60 caracteres.
- **`message`** (Descripción / Carta para Santa): string, 10–600 caracteres (con contador de caracteres visual).

#### Campos adicionales recomendados (enriquecen la experiencia)
- **`country`** (País - opcional): string, máx. 50 caracteres (ej. "México", "España", "Polo Norte").
- **`ageGroup`** (¿Quién escribe?): enum opcional `nino` ("Pequeño/a"), `joven` ("Joven"), `adulto` ("Adulto de corazón"), `mascota` ("Mascota").
- **`behaviorStatus`** (¿Cómo te portaste este año?): enum divertido:
  - `angel` ("✨ ¡Me porté increíble!")
  - `good` ("🎄 Muy bien casi siempre")
  - `trying` ("🍪 Haciendo mi mejor esfuerzo")
  - `mischievous` ("🦌 Un poquito travieso/a")
- **`mainWish`** (Deseo principal / Regalo soñado): string opcional, máx. 80 caracteres (se destaca como etiqueta dorada en la tarjeta).
- **`paperTheme`** (Estilo de la carta): enum visual (`classic` Pergamino, `snow` Nieve Azul, `candy` Bastón Rojo, `gold` Noche Dorada).
- **`isPublic`** (Visibilidad): boolean (por defecto `true`). Permite que alguien envíe una carta privada a Santa sin publicarla en el muro de cartas recientes.
- **`website`** (Honeypot anti-bot): campo oculto para humanos; si viene relleno se descarta silenciosamente.

### 5.2 Esquema del Documento (`Letter`)
```ts
export interface Letter {
  id: string;                  // ID único (UUID / Firestore doc ID)
  trackingCode: string;        // Código festivo visible, ej. "NP-2026-4821"
  authorName: string;
  city: string;
  country?: string;
  ageGroup?: 'nino' | 'joven' | 'adulto' | 'mascota';
  behaviorStatus: 'angel' | 'good' | 'trying' | 'mischievous';
  mainWish?: string;
  message: string;
  paperTheme: 'classic' | 'snow' | 'candy' | 'gold';
  isPublic: boolean;
  spiritCount: number;         // Reacciones ("Espíritu navideño" / corazones)
  createdAt: string;           // ISO 8601 timestamp
}
```

> **Privacidad:** No se solicitan correos electrónicos, teléfonos ni direcciones exactas, y nunca se almacenan ni exponen direcciones IP en los documentos públicos de Firestore.

---

## 6. Especificación del Backend (API REST con Hono)

### 6.1 Endpoints

| Método | Ruta | Descripción | Respuesta |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Healthcheck para Cloud Run y monitoreo. Verifica acceso al repositorio/DB. | `200 OK` `{ status: "ok", storage: "firestore" \| "local", timestamp }` |
| `GET` | `/api/letters` | Obtiene las cartas públicas recientes ordenadas por `createdAt DESC`. Soporta `?limit=12&cursor=<id>`. | `200 OK` `{ items: PublicLetter[], nextCursor: string \| null, totalShown: number }` |
| `POST` | `/api/letters` | Valida, sanitiza, genera `trackingCode`, guarda la carta y la retorna. | `201 Created` `{ letter: PublicLetter }` |
| `POST` | `/api/letters/:id/cheer` | Incrementa de forma atómica (`FieldValue.increment(1)`) el contador de espíritu navideño (`spiritCount`). | `200 OK` `{ id, spiritCount }` |

### 6.2 Seguridad, Validación y Anti-Abuso (Endpoint Público)
1. **Validación estricta:** Middleware `@hono/zod-validator` rechaza payloads inválidos con `400 Bad Request` y errores claros en español.
2. **Sanitización XSS:** Limpieza de etiquetas HTML/scripts en texto libre; en React todo se renderiza como texto plano escapado.
3. **Rate Limiting:**
   - Máximo 5 envíos (`POST /api/letters`) cada 10 minutos por IP (usando headers de proxy confiable `X-Forwarded-For` en Cloud Run).
   - Máximo 30 reacciones por minuto por IP.
4. **Filtro básico de contenido:** Lista configurable de palabras ofensivas/enlaces de spam (`http://`, `https://` bloqueados en el cuerpo para evitar spam SEO).
5. **Security Headers:** Middleware `secureHeaders()` de Hono + CSP (Content Security Policy) adecuada para fuentes/assets propios.
6. **Límite de payload:** Body máximo de `16 KB` en peticiones JSON.

---

## 7. Estrategia de Persistencia

Se implementará una interfaz `LetterRepository`:
```ts
export interface LetterRepository {
  create(input: NewLetterRecord): Promise<Letter>;
  listRecentPublic(limit: number, cursor?: string): Promise<{ items: Letter[]; nextCursor: string | null }>;
  incrementCheer(id: string): Promise<number | null>;
  healthCheck(): Promise<boolean>;
}
```

- **En producción (`STORAGE_MODE=firestore`):**
  - Colección `letters` en **Cloud Firestore**.
  - Índice compuesto: `isPublic (ASC) + createdAt (DESC)` definido en `firestore.indexes.json` para que las consultas de cartas recientes sean instantáneas y económicas.
- **En desarrollo local (`STORAGE_MODE=local`):**
  - Persiste en un archivo local `./data/letters.local.json` (ignorado en `.gitignore`), precargado opcionalmente con 3–4 cartas de ejemplo navideñas para probar la UI de inmediato.

---

## 8. Despliegue en GCP (Cloud Run)

### 8.1 Configuración de Cloud Run
- **Acceso público:** Habilitado mediante `--allow-unauthenticated` (rol `roles/run.invoker` asignado a `allUsers`).
- **Puerto:** La aplicación escucha en `Number(process.env.PORT) || 8080` y host `0.0.0.0`.
- **Recursos sugeridos (bajo costo / tráfico estacional):**
  - CPU: `1 vCPU`
  - Memoria: `512 MiB`
  - Concurrencia: `80` peticiones por instancia
  - Min instances: `0` (scale-to-zero fuera de uso)
  - Max instances: `5` (protección de presupuesto frente a picos o abuso)
  - CPU boost al inicio (`--cpu-boost`) para minimizar *cold start*.

### 8.2 Variables de Entorno
| Variable | Descripción | Default |
| :--- | :--- | :--- |
| `PORT` | Puerto HTTP inyectado por Cloud Run | `8080` |
| `NODE_ENV` | `production` \| `development` | `development` |
| `STORAGE_MODE` | `firestore` \| `local` | `local` |
| `GCP_PROJECT_ID` | ID del proyecto GCP (opcional si usa ADC en Cloud Run) | — |
| `RATE_LIMIT_MAX` | Máximo de cartas por ventana por IP | `5` |

### 8.3 Seguridad IAM en GCP
- El servicio de Cloud Run debe ejecutarse con una **Service Account dedicada** (ej. `buzon-santa-sa@<project>.iam.gserviceaccount.com`) bajo el principio de mínimo privilegio:
  - Único rol requerido: `roles/datastore.user` (acceso a lectura/escritura en Firestore).
- **Dockerfile Multi-Stage:**
  1. `deps`: instala dependencias con `pnpm` / `npm`.
  2. `builder`: compila el frontend Astro + Tailwind v4 y transpila el backend Hono.
  3. `runner`: imagen `node:22-alpine`, ejecuta como usuario no-root (`node`), copia solo `dist/` y dependencias de producción.

### 8.4 Comandos de Referencia para Despliegue
```bash
# 1. Habilitar APIs necesarias
gcloud services enable run.googleapis.com firestore.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com

# 2. Crear base de datos Firestore (una sola vez, región ej. us-central1)
gcloud firestore databases create --location=us-central1

# 3. Desplegar directamente desde código fuente (Buildpacks / Dockerfile)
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

---

## 9. Estructura de Proyecto Propuesta

```text
buzon-de-santa/
├── src/
│   ├── shared/                 # Esquemas Zod, tipos TS y constantes compartidas
│   │   └── letterSchema.ts
│   ├── server/                 # Backend Hono
│   │   ├── index.ts            # Entrypoint HTTP (API + static serving)
│   │   ├── routes/
│   │   │   └── letters.ts      # GET/POST /api/letters, POST /:id/cheer
│   │   ├── middleware/
│   │   │   └── rateLimit.ts
│   │   └── repositories/
│   │       ├── types.ts
│   │       ├── firestoreRepo.ts
│   │       └── localRepo.ts
│   ├── pages/                  # Páginas Astro (SSG)
│   │   └── index.astro
│   ├── components/
│   │   ├── scene/              # Luces, nieve, árbol, Santa, buzón SVG (Astro/CSS)
│   │   └── interactive/        # Islas React: LetterForm, RecentLetters, MailboxModal
│   └── styles/
│       └── global.css          # @import "tailwindcss"; y @theme (Tailwind v4)
├── public/                     # Favicon navideño, sonidos opcionales (.mp3/.ogg)
├── tests/                      # Tests unitarios y de integración (Vitest)
├── Dockerfile                  # Build multi-stage para Cloud Run
├── .dockerignore
├── firestore.indexes.json      # Índice compuesto para cartas públicas recientes
├── astro.config.mjs
├── tsconfig.json
└── package.json
```

---

## 10. Plan de Implementación y Criterios de Aceptación

### Fases de desarrollo
1. **Fase 1 — Base del proyecto:** Inicializar proyecto Node + TypeScript + Astro + React + Tailwind v4 + Hono + Zod y configurar scripts de desarrollo unificado (`dev`, `build`, `start`).
2. **Fase 2 — Backend y Persistencia:** Implementar esquema Zod, filtro anti-spam, `rateLimit`, `LocalLetterRepository`, `FirestoreLetterRepository` y endpoints REST + pruebas de API con Vitest.
3. **Fase 3 — Escena Navideña y UI (Tailwind v4):** Construir layout festivo, guirnalda de luces, nieve, árbol de Navidad, Santa en trineo y el componente visual del Buzón de Santa.
4. **Fase 4 — Interactividad y Muro de Cartas:** Crear el formulario en React con vista previa en tiempo real, animación de envío al buzón, código de rastreo del Polo Norte, muro de cartas recientes y botón de reacción.
5. **Fase 5 — Contenerización y Despliegue GCP:** Crear `Dockerfile`, `firestore.indexes.json`, probar el contenedor localmente en puerto `8080` y documentar/ejecutar el despliegue en Cloud Run con acceso público.

### Criterios de Aceptación (Checklist)
- [ ] El frontend compila con Tailwind CSS v4 sin advertencias y es totalmente responsivo (móvil, tablet, escritorio).
- [ ] Las animaciones navideñas funcionan fluidamente y se desactivan cuando `prefers-reduced-motion: reduce` está activo o mediante toggle del usuario.
- [ ] Enviar una carta válida la persiste y la muestra inmediatamente en el muro de cartas recientes (si `isPublic` es `true`).
- [ ] Campos inválidos, enlaces de spam o exceso de peticiones devuelven respuestas controladas (`400` / `429`) sin exponer stack traces.
- [ ] La imagen Docker arranca escuchando en `$PORT` (`8080`), responde `200` en `/api/health` y sirve tanto los assets estáticos como la API.
- [ ] En Cloud Run, la URL pública es accesible sin autenticación (`--allow-unauthenticated`) y los datos persisten entre reinicios de contenedor.
