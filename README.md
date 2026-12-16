# INTERIOR CONNECTION — MVP v0.3

React/Next.js App Router frontend, NestJS REST API, PostgreSQL. Өмнөх demo-ийн өнгө, CSS, marketplace болон хэрэглэгчийн үндсэн урсгалыг хадгалсан. DOM string renderer/localStorage хэрэглэхээ больсон. Бодит өгөгдөл серверийн PostgreSQL-д хадгалагдана.

## Windows / macOS / Linux local setup

Node.js 22.12+ болон Docker Desktop суулгана. VS Code терминалд:

```bash
npm install
docker compose up -d db
```

backend/.env.example файлыг backend/.env болгон хуулна. Windows PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
```

Админ хэрэгтэй бол backend/.env дотор ADMIN_EMAIL, ADMIN_PASSWORD (12–128 тэмдэгт) тохируулна. Өмнө бүртгэгдсэн хэрэглэгч автоматаар админ болохгүй. Нууц үгийг git-д commit хийхгүй.

Туршилтын 7 санал, 2 хүсэлт болон 3 тусдаа demo хэрэглэгч нэмэх (заавал биш):

```bash
npm run db:seed
```

Терминалд анх үүссэн demo account-ын санамсаргүй нууц үг хэвлэгдэнэ. Дахин seed хийхэд нууц үг солигдохгүй. Өөрөө бүртгүүлж болно.

Терминал 1:

```bash
npm run api
```

Терминал 2:

```bash
npm run dev
```

http://localhost:3000 — frontend. http://localhost:4000/api/health — API/DB health.
API startup үед schema үүсгэнэ. Frontend /api замыг NestJS рүү proxy хийнэ.

```bash
npm run api:check
npm run build
npm start
```

## Бүтэц

- app/ — Next.js routes, layout, CSS
- components/ — React Marketplace, Accounts, Orders, Dashboard, UI, Platform
- lib/api.js — REST client
- backend/src/ — NestJS API, DB, seed
- backend/sql/001_init.sql — PostgreSQL schema
- docker-compose.yml — local PostgreSQL

## MVP
Бүртгэл, нэвтрэх/гарах, PostgreSQL session, customer/org/freelancer/admin эрх; байгууллагын суурь профайл; бүтээгдэхүүн, үйлчилгээ, түрээс нэмэх/устгах; marketplace хайлт/шүүлтүүр; шууд захиалга, RFQ, тендер, нууц санал, гүйцэтгэгч сонгох; захиалгын 1:1 текст чат; админ жагсаалт, dashboard.

Тендерийн санал болон оролцогчийн чат/нэрийг тендер хаагдах хүртэл захиалагчид харуулахгүй. Санал бүр provider-ийн эрхтэй, RFQ-ийн бусад өрсөлдөгчийн саналыг серверээс буцаахгүй. Admin-д саналын үнийн дэлгэрэнгүй харагдахгүй.

## Хязгаарлалт
Энэ нь хөгжүүлэлтийн MVP; production-д бэлэн гэж үзэхгүй. Банк, DAN, цахим гарын үсэг, төлбөр, гэрээ, төслийн үе шат, файл upload/portfolio, үнэлгээ, байгууллагын олон ажилтан/салбар, тайлан, audit, email verification, password reset, rate limiting болон бодит цагийн чат хараахан хэрэгжээгүй. Frontend нь мэдээллээ дахин татаж шинэчилдэг. Тендерийн үнэлгээний жин/автомат оноолт байхгүй. API болон database-ийн integration test, npm build-ийг ажиллуулж баталгаажуулах шаардлагатай. Өмнөх browser demo өгөгдөл шинэ DB-д автоматаар шилжихгүй.

Production-д HTTPS, COOKIE_SECURE=true, WEB_ORIGIN=https://your-domain, API_URL backend URL, хамгаалалттай DATABASE_URL, secret management, migrations, monitoring, backups, rate limiting, privacy/security review шаардлагатай. GitHub Pages дангаараа NestJS/PostgreSQL ажиллуулахгүй.

## V0.4 — Dark premium UI
Нүүр хуудас нь hero зураг, хайлт, 6 ангилалтай. Зах зээл, гүйцэтгэгчид, тендер, сонгогдсон ажлуудыг тусад нь үзүүлнэ. Локал hero зураг: public/images/interior-hero.webp (reference mockup-аас текстгүй хэсгийг тайрч оптимизац хийсэн). Backend/schema өөрчлөгдөөгүй. `npm run dev` ажиллуулж browser дээр шалгана.

## V0.4.1 — Scrollable homepage
Hero болон зургаан ангиллын тусдаа viewport-sized section. Ангиллын товч native hash link ашиглаж, scroll animation-гүй шууд очно. Sticky header-ийн өндрийг ResizeObserver хэмжинэ. Ангилал бүр PostgreSQL API-аас ирсэн 3 хүртэл санал, дэлгэрэнгүй marketplace link харуулна. Жижиг дэлгэц дээр контент таслахгүйн тулд section өсөж болно. Backend/schema өөрчлөгдөөгүй.

## V0.5 — Scroll storytelling
Six editorial category chapters with individual palettes and original SVG illustrations. Native scroll position drives parallax, image reveal, sticky chapters on sufficiently large screens, active anchor navigation and page progress. Anchor links remain instant; mobile and reduced-motion users get normal scrolling. Two API-backed listing previews per category. No additional dependencies or backend/schema changes. Pinterest reference was inaccessible; the animation direction is an original interpretation rather than a verified reproduction.

## V0.7 — Showcase imagery
The homepage uses local illustrative WebP assets in `public/images/showcase/`: home, design, construction, furniture, materials, equipment, additional (1280×640 display assets and 240×140 thumbnails). These are AI-generated concept imagery cropped from mockups and resampled, not real completed provider projects or native high-resolution photographs. If the image bundle is not installed, the previous homepage background and category SVG illustrations are used as fallbacks. Copy the bundle's public folder into the repository root, then run npm run dev. No backend changes.

## V0.7.1 — Image quality fix
All 14 WebP assets are now committed in public/images/showcase/. The homepage background is an original AI-generated 1821×864 image, encoded at WebP quality 94 without upscaling, with a 320×200 thumbnail. Other six category images retain the illustrative V0.7 crops. No separate asset installation is required. Hero zoom and overlay are reduced. Pull main and refresh the browser.

## V0.7.2 — Image loading reliability
Showcase images use Next.js static imports and content-hashed asset URLs instead of runtime public path strings. Thumbnails retry with the full-resolution asset if loading fails; original SVG fallback stays visible until the image has loaded, including pre-hydration failures. Hero uses the new image and the previous hero as a fallback. Run `npm run images:check` to check all 14 local files (full pixel decoding if Sharp is installed). Stop the dev server, pull main, and restart it; refresh the browser with Ctrl+F5. If needed, delete only the .next build cache while the server is stopped. No database changes.

## V0.9 — Provider directory
Restart backend after pulling: existing init SQL creates provider_profiles without dropping any existing data. GET /api/providers lists registered org/free accounts, including those without listings; PATCH /api/provider-profile edits the authenticated provider's public bio, links, experience, availability and up to 20 portfolio entries. Profiles show actual active listings and self-reported portfolio data. Direct requests can target a provider without choosing a listing. Edit from /profile. Portfolio supports external links, not file uploads. No fake reviews or project counts are generated.

## V0.10 — Projects and tenders UX
Projects show selected orders and pending direct requests, not invented completion percentages. Tenders show open public requests and a customer's own announcements in separate tabs, with search and category/type filters. The order form and detail page are simplified; existing quote visibility and selection rules remain unchanged. No new database schema or API changes.

## V0.11 — Customer lifecycle
Restart the API to create the additive customer_plans and project_workspaces tables. /planner saves one editable customer draft with explicit quantities/rates and publishes a real RFQ; /compare compares actual directory/listing data; order details include quote comparisons and a participant-only workspace for selected orders. Both parties must approve the same terms and weighted milestones before work starts. Providers submit reports and customers approve/revise milestones; final acceptance requires all milestones approved and a customer checklist. External payment records are manually acknowledged, not payment processing. Completed projects support repair requests and a single public review by the customer. No legal e-signature, file upload, bank integration or automatic warranty entitlement verification. Do not reset existing DB.

## V0.12 — Request flow and account fixes
Restart the API: startup adds the cancelled/declined order statuses, quotes.version and messages.read_at to the existing database without dropping data. Guests can fill in direct, RFQ and tender forms; the draft stays in sessionStorage while they register or sign in (`next` accepts same-site paths only). Listing requests calculate the budget from quantity × unit price. Customers can cancel requests before a provider is selected, providers can decline direct requests, and edit their listings and open quotes. Accepting a quote requires the version the customer saw. Bids on a tender cancelled before its deadline stay sealed. /messages lists conversations with unread counts. Admins verify organizations from /admin/users; renaming an organization clears its verification. Freelancers cannot be verified yet.
