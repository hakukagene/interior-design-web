# INTERIOR CONNECTION — Frontend v0.2

Өмнөх дан HTML demo-г дизайныг нь хадгалан Next.js App Router руу шилжүүлсэн frontend хувилбар.

## Ажиллуулах
Node.js 22 LTS (эсвэл 20.9+) болон npm суулгасан байна.

```bash
npm install
npm run dev
```

http://localhost:3000 дээр нээнэ.

Production build:
```bash
npm run build
npm start
```

## Бүтэц
- app/layout.jsx — үндсэн layout, metadata
- app/page.jsx — нүүр route
- app/globals.css — өмнөх demo-ийн бүрэн CSS
- components/DemoApp.jsx — React client shell
- lib/demo.js — өмнөх demo-ийн үйлдэл, дэлгэцийн renderer, localStorage

Marketplace, хайлт/шүүлтүүр, захиалга, RFQ, тендер, профайл, чат, байгууллага, freelancer, админ demo хэвээр. Өгөгдөл browser localStorage-д хадгалагдана. Өмнөх HTML-ийн ic-demo-v1 түлхүүрийг хадгалсан (ижил origin дээр өгөгдөл хадгалагдана).

Энэ нь үе шаттай frontend migration: үндсэн React shell болон App Router ашигласан боловч дэлгэцийн дотоод renderer нь өмнөх JavaScript template/DOM хэвээр. Backend, DB, бодит эрхийн хамгаалалт, DAN, цахим гарын үсэг, төлбөрийн API байхгүй. Demo-д хувийн бодит мэдээлэл бүү оруул.

Vercel дээр Next.js төсөл болгон deploy хийх боломжтой. GitHub Pages-д шууд байршуулахад static export тохиргоо тусад нь хэрэгтэй.
