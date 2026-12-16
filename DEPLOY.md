# Deploying Shiny on free plans

| Part | Service | Free plan |
|---|---|---|
| Website | Cloudflare Pages | unlimited visits and bandwidth for static files |
| API | Render (web service, `render.yaml`) | sleeps after 15 minutes without visits; the first visit after that waits about a minute |
| Database | MongoDB Atlas M0 | 512 MB storage |
| Product photos | Cloudinary | 25 credits a month (storage, bandwidth and resizing together) |
| Email | Brevo | 300 emails a day |

Secrets (database password, API keys) are typed into each service's dashboard. They never go in the repository.

## 1. Database: MongoDB Atlas
1. Create an **M0 Free** cluster in **Frankfurt (eu-central-1)**.
2. Under **Database Access**, add a user with a strong password.
3. Under **Network Access**, allow `0.0.0.0/0` (Render has no fixed address).
4. Go to **Connect → Drivers** and copy the connection string. Put your password in it, and add the database name after `.net/`:
   `mongodb+srv://USER:PASSWORD@cluster.xxxxx.mongodb.net/shiny?retryWrites=true&w=majority`

## 2. API: Render
1. Sign in with GitHub, then choose **New → Blueprint** and pick this repository. Render reads `render.yaml`.
2. When Render asks for the secret values, fill them in:
   - `DATABASE_URL`: the Atlas string from step 1.
   - `CLOUDINARY_URL`: the Cloudinary dashboard's "API environment variable" (`cloudinary://…`).
   - `BREVO_API_KEY` and `EMAIL_FROM`: `EMAIL_FROM` is `Shiny <the sender email you verified in Brevo>`.
   - `HUGGINGFACE_API_KEY`: for virtual try-on.
   - `FRONTEND_URL`: the website address from step 3. You can come back and set it after step 3.
   - `API_PUBLIC_URL`: this service's own address, for example `https://shiny-api.onrender.com`.
3. Once it is live, `https://<api>/api/v1/health` answers `{"status":"ok"}`.
4. Create the owner account from Render's **Shell** tab:
   `OWNER_EMAIL=you@example.com OWNER_PASSWORD='a long password' npm run create-owner`

## 3. Website: Cloudflare Pages
1. Go to **Workers & Pages → Create → Pages → Connect to Git** and pick this repository.
   - Project name: for example `shiny-eg`, which gives `shiny-eg.pages.dev`.
   - Build command: `npm run build`. Output directory: `dist`.
2. Add these environment variables:
   - `VITE_API_BASE_URL` = `https://<api>/api/v1`
   - `VITE_SITE_URL` = `https://shiny-eg.pages.dev`
   - `NODE_VERSION` = `22`
   - Optional: `VITE_META_PIXEL_ID`, your Meta Pixel id.
3. Deploy. Then set `FRONTEND_URL` on Render to the site address. Render redeploys by itself.

If the API ever moves to an address that does not end in `.onrender.com`, add that address to `connect-src` in `public/_headers`.

## 4. Optional: own domain
- **Free:** register a subdomain at DigitalPlat FreeDomain, for example `shiny.dpdns.org`. Point it at Cloudflare and add it under the Pages project's **Custom domains**.
- **Paid:** a `.com` costs about $10 a year at cost through Cloudflare Registrar.
- After adding a domain, put the new address in:
  - `VITE_SITE_URL` (Pages);
  - `FRONTEND_URL` (Render), or in `CORS_ORIGINS` if you keep both addresses.

## Staying inside the free limits
- **Photos:** they are compressed in the browser (WebP, longest side 1,600 px) and stored once on Cloudinary. Identical photos are stored once. Each page asks for the size it shows (cards about 400 px), in WebP or AVIF. When a product is deleted, photos no other product uses are deleted too.
- **Catalogue reads:** they come from a one-minute memory cache that is cleared on every change. Browsers re-check with an ETag, and when nothing changed the API sends no data. Answers are gzip-compressed.
- **The notification bell** checks once a minute, and only while the tab is open.
- **Render sleeping:** the first visitor after a quiet period waits about a minute. The website itself still opens instantly from Cloudflare, and only the product list waits.
- **Watch the dashboards:**
  - Atlas storage stays far below 512 MB once photos are on Cloudinary. Orders and reviews are small.
  - Cloudinary usage shows under **Settings → Usage**.
- **Photos already stored inside the database** (from before Cloudinary) can be moved:
  - Preview first: `npm run move-images` in `fluffy-backend`.
  - Then move them: `npm run move-images -- --apply`.
