# INTERIOR CONNECTION

Next.js, NestJS болон PostgreSQL дээр ажилладаг интерьерийн үйлчилгээний платформ.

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

## Одоогийн хувилбар

Захиалагч, гүйцэтгэгчийн хоёр талт ажлын урсгалд төсөв, харьцуулалт, нууц тендер, ажлын хуваарь, өдрийн тайлан, гүйцэтгэл, зардал, гэрээ, төлбөр болон баталгаа багтана. Зочны сагс тухайн хөтөч дээр хадгалагдана. Захиалагч нэвтрэхэд серверийн сагстай нэгтгэнэ. Саяхны үзэлт, түр хадгалсан бараа хөтөч дээр үлдэнэ. Дэлгэрэнгүй хуудасны «Бүртгэлдээ хадгалах» товч бараа, гүйцэтгэгчийг серверт хадгална.

| Хуудас | Ашиглах нь |
| --- | --- |
| `/profile` | Зураг, имэйл батлах, мэдэгдлийн сонголт, бүртгэлийн дугаар, хадгалсан зүйлс, данс устгах |
| `/office` | Эзэмшигч ажилтны профайлын дугаараар салбар, харилцагч, загвар, борлуулалтын эрхийг тусад нь олгоно. Ажилтанд захиалагч, гүйцэтгэгчийн хувийн чат, гэрээний эрх шилжихгүй. |
| `/orders/:id` | Чат, гэрээ, гарын үсэг, урьдчилгаа эсвэл үе шатны нэхэмжлэх. Хаагдаагүй тендерт санал, оролцогчийн нэр, чат нууц байна. |
| `/notifications` | Чат, тендер, төлбөр, хүсэлт болон гомдлын мэдэгдлүүд |
| `/payments` | Нэхэмжлэх, төлөв шалгах, буцаалт хүсэх, нэмэлт үйлчилгээ |
| `/admin` | Хэрэглэгч, баталгаажуулалт, зар, ангилал, төсөл, тендер, төлбөр, үнэлгээ, гомдол, баннер, нүүр хуудасны гарчиг, хандалт, бүртгэлийн түүх, үнэ ба шимтгэл |

Гэрээний хэвлэх цонхонд PDF хадгалах боломжтой. Нэвтэрсэн тал нэрээ оруулж зөвшөөрөхөд гэрээний SHA-256 хэш, хэрэглэгчийн ID, цагийг хадгална. Гэрчилгээтэй тоон гарын үсгийн үйлчилгээ холбогдоогүй. Бүртгэл устгахад идэвхтэй захиалга, шийдээгүй нэхэмжлэхийг эхлээд шийдвэрлэнэ. Нэвтрэх эрх, профайл, хувийн төлөвлөгөө, хадгалсан сонголтыг устгаж, хэлцэл, чат, тайлангийн түүхийг үлдээнэ.

## Сагс, хүргэлт, портфолио, тендер

API-г дахин эхлүүлэхэд `003_storefront.sql` нэг удаа хэрэгжинэ. Одоо байгаа мэдээллийг устгах шаардлагагүй. Эхлээд өгөгдлийн санг нөөцлөөрэй.

- Бараа нийтлэхдээ хүргэлтийн үнэ болон хоногийг оруулна. Үнэ хоосон бол өөрөө авах боломжтой. 0 ₮ бол үнэгүй хүргэнэ. Засах хуудсанд нэг барааны купоныг тохируулна.
- Сагсны нэг баталгаажуулалтаар өөр өөр зар бүрд тусдаа захиалга үүснэ. Нэг зарын өнгө, хэмжээний сонголтууд нэгдэж хүргэлтийн хөлсийг нэг удаа тооцно. Худалдагч захиалгыг баталж хүргэлтийн мэдээлэл оруулна. Захиалагч барааг хүлээн авснаа баталж үнэлгээ өгнө. Автомат төлбөр, хүргэлтийн компанийн API ашиглахгүй.
- Профайлаас нэг ажилд 8 хүртэл нийтэд нээлттэй зураг нэмнэ. Баримт шалгуулах хүсэлтийг тусдаа илгээнэ. Админ байгууллага, гүйцэтгэгчийн хэсгээс шалгана. Сул өдрөөр хүсэлт ирэхэд тухайн өдөр захиалагдана. Хүсэлтийг цуцлах эсвэл татгалзахад дахин сул болно.
- Тендер, үнийн саналд талбайг м²-аар оруулна. Нийтийн план нь JPG, PNG байна. Тендерийн бусад хавсралт тусдаа эрхтэй. Шүүлтүүр дотроос жагсаалтыг Excel рүү татна. API таван минут тутамд хаах хугацааг шалгаж сүүлийн 24 цагт захиалагч, санал өгсөн болон хадгалсан хэрэглэгчдэд нэг удаа мэдэгдэнэ.

## Серверийн тохиргоо

`backend/.env.example` дотор хувьсагчдын нэр бий. Нууц утгуудыг git-д оруулахгүй. HTTPS орчинд `COOKIE_SECURE=true`, `PUBLIC_ORIGIN` болон `WEB_ORIGIN`-д вебийн бүтэн origin-ийг зам, эцсийн ташуу зураасгүй заана. Хэд хэдэн зөвшөөрсөн origin-ийг WEB_ORIGIN-д таслалаар салгаж болно. Next.js-ийн `API_URL` нь NestJS-ийн хаяг. Прокси нь `/api/live` дээр WebSocket Upgrade-г дэмжих ёстой.

- Google OAuth-ийн callback нь `PUBLIC_ORIGIN/api/auth/google/callback`. Google хэрэглэгч, утасны бүртгэл анх захиалагчаар үүснэ. Өмнөх имэйл бүртгэлийг Google хэрэглэгчтэй автоматаар холбохгүй.
- OTP-д санамсаргүй, урт `OTP_SECRET`, имэйлд SMTP_URL болон MAIL_FROM, SMS-д HTTPS SMS_URL болон SMS_TOKEN тохируулна. SMS зуучлагч нь Bearer эрхтэй POST хүсэлтээр `{"to":"+976…","text":"…"}` авч амжилтад 2xx буцаана. Код 10 минут хүчинтэй, 5 удаа оролдоно.
- Web Push-д VAPID түлхүүрийн хос болон `VAPID_SUBJECT` хэрэгтэй. Хэрэглэгч профайлаас зөвшөөрнө. Нэг API процесс дотор WebSocket холболт, хүсэлтийн давтамжийн тоолуурыг удирдана. Олон сервер ашиглахын өмнө нийтлэг түгээлт, хязгаарлалт тохируулна.
- Зураг, чатын PDF нэг бүр 4 МБ хүртэл. S3_BUCKET, AWS_REGION болон серверийн AWS эрх тохируулбал шинэ файлууд хувийн bucket-д хадгалагдана. S3_ENDPOINT нь нийцтэй үйлчилгээний нэмэлт тохиргоо. Үгүй бол PostgreSQL ашиглана. Профайл, зарын зураг нийтэд харагдана. Чатын файлуудыг API-аар зөвхөн хоёр тал авна.

## Төлбөр болон орлого

Мерчантын нэвтрэх өгөгдөл байхгүй үед төлбөрийн товч идэвхгүй. Хэрэглэгчийн бодит мөнгөөр ашиглахаас өмнө үйлчилгээ бүрийн туршилтын орчинд амжилт, цуцлалт, алдаа, давхардсан callback болон дансны тулгалтыг шалгана.

- QPAY_URL нь Merchant V2-ийн үндсэн хаяг (`/v2`-г код нэмнэ). QPAY_USER, QPAY_PASSWORD, QPAY_CODE шаардлагатай. Callback нь төлөх төлөвийг серверээс дахин лавлана. Дүн, валют, төлөв таарсан үед л бүртгэнэ. И-баримтыг QPay-аар төлсөн иргэний утасны дугаараар хүснэ.
- Голомтын SocialPay-д GOLOMT_ENDPOINT, GOLOMT_SECRET, GOLOMT_BEARER_TOKEN, GOLOMT_SUCCESS_STATUS тохируулна. Амжилттай inquiry хариуны төлөвийг мерчантын орчноос баталгаажуулна. Төлбөрийн хуудас руу буцсаны дараа «Төлөв шалгах» товч ашиглана.
- Буцаалт хүссэний дараа админ И-баримт гараагүй QPay гүйлгээний бүтэн буцаалтыг эхлүүлнэ. SocialPay эсвэл И-баримт гарсан тохиолдолд банк, тайлангийн тулгалтыг тусад нь хийнэ. Тодорхойгүй хариутай гүйлгээг дахин оролдохоос өмнө мерчантын хуулгатай тулгана.
- Админ шимтгэлийн хувь болон 30 хоногийн багцын үнийг тохируулна. Анх үнэ тохируулаагүй. Онцлох зар, баннер, Premium, холбогдох хүсэлт, тендерийн мэдээлэл, барааны үзүүлэлт, онцлох портфолиог төлбөр баталгаажсаны дараа идэвхжүүлнэ. Автомат сунгалт байхгүй. Шимтгэл нь тооцооны бүртгэл. Банкны данс хооронд орлого автоматаар хуваарилахгүй.

## Өгөгдлийн сан ба тест

API эхлэхэд `backend/sql` дэх дугаарласан файлуудыг дарааллаар хэрэгжүүлж, `schema_versions` хүснэгтэд бүртгэнэ. Өмнөх хувилбарын санг анх шинэчлэхэд 001 файлыг нэг удаа дахин хэрэглэнэ. Шинэчлэл хийхээс өмнө нөөц хуулбар авна. Дараагийн өөрчлөлтийг шинэ дугаартай SQL файлд бичнэ.

`npm run test:platform` тушаалд NODE_ENV=test болон тусдаа, хоосон `platform_test` сан заасан DATABASE_URL шаардлагатай. Тест бодит PostgreSQL, HTTP, WebSocket ашиглана. Google, SMTP, SMS болон банкны хариуг туршилтын өгөгдлөөр орлуулна. GitHub Actions мөн үндсэн build, хөтчийн 4 хэмжээ, өмнөх захиалга, тендер, төслийн шалгалтыг ажиллуулна.

## Өмнөх хувилбаруудын тэмдэглэл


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
