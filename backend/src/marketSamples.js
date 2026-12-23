const { randomBytes } = require('node:crypto');
const { passwordHash } = require('./db');

const providers = {
  org: ['org', 'Форма студи', 'Улаанбаатар', 'Орон сууцны төлөвлөлт, интерьерийн ажлын зураг гаргадаг студи. Тавилгын байршил, гэрэлтүүлэг, материалын сонголтыг нэг зураг дээр уялдуулдаг.', 'Forma Studio (demo)'],
  free: ['free', 'Б. Тэмүүлэн', 'Улаанбаатар', 'Айлын цахилгааны жижиг засвар, гэрэлтүүлгийн угсралт хийдэг. Дуудлага өгөхдөө ажлынхаа зургийг явуулбал хэрэгтэй эд ангийг урьдчилж хэлж өгнө.', 'Б. Тэмүүлэн (demo)'],
  joinery: ['org', 'Ховил модон хийц', 'Улаанбаатар', 'Гал тогоо, хувцасны өрөөний тавилгыг орон зайд нь тааруулж хийдэг жижиг цех. Хэмжилтэд хавтангийн дээж авч очно.'],
  finish: ['org', 'Тэгш өнцөг засал', 'Улаанбаатар', 'Хана, таазны заслын бригад. Ажлын хөлс, материалын тооцоог тусад нь гаргаж өгнө.'],
  light: ['org', 'Дулаан туяа', 'Улаанбаатар', 'Гэрийн дотор гэрэлтүүлэг, зочны өрөөний жижиг хэрэгсэл худалдаалдаг. Өнгө, хэмжээг нь газар дээр нь үзэж сонгож болно.'],
  tools: ['org', 'Дархан багаж түрээс', 'Дархан', 'Өрөм, тэгш ус, тоос сорогчийг дагалдах хэрэгслийн хамт хоногоор түрээслүүлнэ.'],
  cargo: ['free', 'Д. Мөнхтөр', 'Эрдэнэт', 'Хот дотор жижиг ачаа зөөдөг. Авах, буулгах газрын байршил болон ачааны хэмжээг явуулж цаг тохироорой.'],
  stylist: ['free', 'С. Мишээл', 'Улаанбаатар', 'Тавилгын байршил, өнгө материалын сонголтод зөвлөгөө өгнө. Одоо байгаа тавилгыг тань аль болох ашиглах дуртай.'],
  stone: ['org', 'Ирмэг чулуун хийц', 'Эрдэнэт', 'Гал тогооны тавцан, цонхны тавцанг хэмжээгээр нь зүсэж, ирмэг өнгөлж өгнө.'],
};

// Keep the old titles as migration keys, never as public listing identifiers.
const offers = [
  {
    key:'kitchen', old:'Захиалгат гал тогооны тавилга', seller:'joinery', cat:2,
    title:'Гал тогооны дээд, доод шүүгээ захиалгаар хийнэ',
    price:1250000, unit:'/ уртааш м', images:['journey/materials','images/showcase/furniture'],
    description:'Хананыхаа урт, хөргөгч, плитканы байрлалыг зургаар явуулбал эхний тооцоог гаргаад өгье. Нэг метрийн үнэд дээд, доод шүүгээ, зөөлөн хаагддаг нугас, угсралт орсон. Чулуун тавцан, угаалтуурыг тусад нь тооцно.',
    details:{colors:'Цагаан царс,Элсэн шаргал,Бал чулуун саарал',materials:'Ламинатан хавтан',duration:'Хэмжээ баталснаас хойш 12–16 ажлын өдөр',warranty:'Угсралтад 12 сар'},
  },
  {
    key:'layout', old:'Орчин үеийн интерьер дизайн', seller:'org', cat:0,
    title:'2–3 өрөө байрны интерьер, 3D дүрслэл ба ажлын зураг',
    price:85000, unit:'/ м²', images:['images/showcase/design','images/showcase/home','journey/hero'],
    description:'Засвар эхлэхээс өмнө тавилгаа хаана байрлуулахаа шийдэхэд тань тусална. Эхлээд хоёр хувилбар зурж, сонгосон хувилбараар өрөө бүрийн 3D дүрслэл, гэрэл, залгуурын план, материалын жагсаалт гаргана. Хоёр удаагийн засвар үнэд багтсан.',
    details:{duration:'60 м² орчим байранд 15–20 ажлын өдөр',availability:'Ажлын өдрүүдэд хэмжилтийн цаг авна'},
  },
  {
    key:'sconce', old:'Дулаан өнгийн ханын гэрэл', seller:'light', cat:3, kind:'Бүтээгдэхүүн',
    title:'Гал тогооны унждаг цагираг гэрэл · 3000K',
    price:89000, unit:'/ ш', images:['images/showcase/home'],
    description:'Гал тогооны арал, хоолны ширээний дээр өлгөхөд тохиромжтой дулаан туяатай LED гэрэл. Утасны уртыг 30–100 см хооронд тааруулна. Үнэ нь нэг ширхэгийнх. Хосоор авах бол ижил өнгөний үлдэгдлийг лавлаарай.',
    details:{original:109000,stock:12,colors:'Хар,Гуулин шар',sizes:'Ø 40 см',delivery:'Хот дотор 6,000₮. Баянзүрхээс өөрөө авч болно.',warranty:'6 сар'},
  },
  {
    key:'drill', old:'Өрөм, гар багаж түрээс', seller:'tools', cat:4, kind:'Түрээс',
    title:'Цохилттой өрөм, хошууны комтой нь түрээслүүлнэ',
    price:35000, unit:'/ хоног', images:['images/showcase/equipment'],
    description:'Шинэ Дарханаас өглөө аваад маргааш нь авсан цагтаа буцааж болно. Хайрцагт 6, 8, 10 мм-ийн хошуу, нэмэлт бариул бий. Авахдаа хамт залгаж шалгана. Хүргүүлэх бол байршлаа явуулаарай.',
    details:{deposit:'150,000₮, бүрэн хүлээлгэж өгсний дараа буцаана',availability:'Өдөр бүр 09:00–19:00'},
  },
  {
    key:'finish', old:'Иж бүрэн дотор засал', seller:'finish', cat:1,
    title:'Шинэ байрны дотор засал · хана, тааз, шал',
    price:145000, unit:'/ м²', images:['images/showcase/construction','journey/construction'],
    description:'Хоосон байрны хана тэгшилж будах, тааз эмульсдэх, ламинат болон хүрээ суулгах ажлыг багаараа авна. Талбайг шалны хэмжээгээр тооцдог. Энэ нь зөвхөн ажлын хөлс. Хуучин засал хуулалт, нойтон өрөөний ажлыг үзэж байж тусад нь тохирно.',
    details:{duration:'50 м² байранд ойролцоогоор 3 долоо хоног',availability:'Амралтын өдөр очиж хэмжилт хийж болно'},
  },
  {
    key:'styling', seller:'stylist', cat:5,
    title:'Зочны өрөөгөө одоо байгаа тавилгаар нь шинэчилье',
    price:95000, unit:'/ уулзалт', images:['journey/furniture','journey/home'],
    description:'Буйдан, зурагт, хоолны ширээгээ яаж байрлуулах дээр эргэлзэж байна уу? Гэрт тань очиж хамт хэмжээд, хоёр өөр байрлал туршиж үзнэ. Дараа нь хэмжээс бүхий жижиг план, хөшиг болон хивсний өнгөний санал явуулна.',
    details:{duration:'90 минут',availability:'Бямба, Нямд 11:00 эсвэл 15:00 цагт'},
  },
  {
    key:'quartz', seller:'stone', cat:3, kind:'Бүтээгдэхүүн',
    title:'Судалтай цагаан кварцан тавцан · 20 мм',
    price:385000, unit:'/ уртааш м', images:['images/showcase/materials','journey/materials'],
    description:'60 см гүнтэй гал тогооны тавцанг хэмжээгээр нь бэлтгэнэ. Урд ирмэгийн өнгөлгөө үнэд орсон. Угаалтуур, плитканы нүх гаргах бол загварын дугаар эсвэл шаблоноо авч ирээрэй. Цех дээр үлдэгдэл хавтангаас сонгож болно.',
    details:{stock:18,original:420000,delivery:'Эрдэнэт хот дотор хүргэлтийг зайгаар тооцно.',duration:'Зүсэлт, өнгөлгөө 3–5 ажлын өдөр'},
  },
  {
    key:'cargo', old:'Барилгын материал хүргэлт', seller:'cargo', cat:5,
    title:'Эрдэнэтэд тавилга, барилгын материал зөөнө',
    price:65000, unit:'/ рейс', images:['images/showcase/additional'],
    description:'Битүү бүхээгтэй машинаар дэлгүүрээс тань ачааг авч хаягаар хүргэнэ. Тэвшний урт 2.8 м. Зураас гарахаар эд зүйлд бүтээлэг, бэхэлгээний оосор авч явдаг. Дээрх үнэ хот дотор нэг цэгээс нөгөө цэгт хүргэх үнэ, давхарт гаргах бол урьдчилж хэлээрэй.',
    details:{availability:'Өдөр бүр 08:00–20:00',duration:'Ачиж буулгах 30 минут багтана'},
  },
  {
    key:'wardrobe', seller:'joinery', cat:2, kind:'Бүтээгдэхүүн',
    title:'Нээлттэй хувцасны шүүгээ, 120 см модуль',
    price:780000, unit:'/ модуль', images:['images/showcase/furniture'],
    description:'Хоёр тасалгаатай, нэг талдаа өлгүүрийн төмөр, нөгөө талдаа таван тавиуртай. Тавиурын өндрийг өөрчилж болно. Зураг дээрх шиг хэд хэдэн модулийг залгаж тавих боломжтой. Дотор гэрэлтүүлэг тусдаа үнэтэй.',
    details:{stock:4,colors:'Самар,Цайвар царс',sizes:'120 × 55 × 220 см',delivery:'Улаанбаатар хотод угсралт багтсан. Хүргэлт 25,000₮.'},
  },
  {
    key:'lighting', old:'Цахилгаан монтажийн үйлчилгээ', seller:'free', cat:1,
    title:'Таазны гэрэл, унтраалга суурилуулах дуудлага',
    price:120000, unit:'/ дуудлага', images:['journey/home'],
    description:'Бэлэн утастай гурван хүртэл цэгт энгийн гэрэл суурилуулж, унтраалгыг шалгаж өгнө. Таазныхаа төрөл, өндөр, гэрлийн зургаа чатанд явуулаарай. Шинээр утас татах, хүнд люстр өлгөх бол ажлаа үзээд үнэ хэлнэ.',
    details:{availability:'Ажлын өдөр 18:00 цагаас хойш, амралтын өдөр цагаар',duration:'1–2 цаг'},
  },
  {
    key:'samples', seller:'stylist', cat:0,
    title:'Шал, ханын өнгө болон материалын сонголт гаргана',
    price:180000, unit:'/ өрөө', images:['journey/design','journey/equipment'],
    description:'Дэлгүүр дээр гоё харагдсан өнгө гэрт өөр харагдах нь бий. Өрөөний өдрийн болон оройн зураг, хадгалж үлдэх тавилгын өнгөнд тааруулж хоёр багц санал бэлдэнэ. Будгийн код, шалны загвар, хаанаас үзэх жагсаалтыг PDF-ээр өгнө.',
    details:{duration:'Зураг, хэмжээгээ ирүүлснээс хойш 3 өдөр'},
  },
  {
    key:'laser', seller:'tools', cat:4, kind:'Түрээс',
    title:'Ногоон лазер тэгш ус, гурван хөлтэй суурь',
    price:25000, unit:'/ хоног', images:['images/showcase/equipment'],
    description:'Плита наах, гал тогооны шүүгээний түвшин авахад хэрэглэнэ. Суурь, нөөц зай, цэнэглэгчтэй нь өгнө. Дарханд ажлын талбай дээрээ хэд хоног хэрэглэхээ хэлбэл урьдчилж захиалж болно.',
    details:{deposit:'100,000₮',availability:'Авах цагаа өмнөх өдөр тохирно'},
  },
];

async function seedMarket(db) {
  if (process.env.NODE_ENV === 'production') throw Error('Demo seed is disabled in production');
  await db.query('SELECT pg_advisory_xact_lock(6736053)');
  const owners = {};
  for (const [key,[role,name,location,bio,legacy]] of Object.entries(providers)) {
    const email = key + '@demo.invalid';
    let account = (await db.query('SELECT id,name,role FROM users WHERE email=$1 FOR UPDATE',[email])).rows[0];
    if (!account) {
      const hash = passwordHash(randomBytes(32).toString('base64url'));
      account = (await db.query('INSERT INTO users(email,password_hash,name,role) VALUES($1,$2,$3,$4) RETURNING id',
        [email,hash,name,role])).rows[0];
      if (role==='org') await db.query('INSERT INTO organizations(owner_id,name) VALUES($1,$2)',[account.id,name]);
    } else if (account.role!==role || (account.name!==name && account.name!==legacy)) {
      throw Error('Unexpected demo account: '+email);
    } else if (legacy && account.name===legacy) {
      await db.query('UPDATE users SET name=$2 WHERE id=$1',[account.id,name]);
      await db.query('UPDATE organizations SET name=$2 WHERE owner_id=$1 AND name=$3',[account.id,name,legacy]);
    }
    await db.query('UPDATE users SET is_demo=true WHERE id=$1',[account.id]);
    owners[key]=account.id;
    await db.query(`INSERT INTO provider_profiles(user_id,bio,location,availability)
      VALUES($1,$2,$3,'available') ON CONFLICT(user_id) DO NOTHING`,[account.id,bio,location]);
  }

  for (const [i,offer] of offers.entries()) {
    const {key,old,seller,title,cat,kind='Үйлчилгээ',price,unit,description,images,details}=offer;
    const owner=owners[seller];
    const found=await db.query(`SELECT id FROM listings WHERE owner_id=$1
      AND (details->>'sampleKey'=$2 OR title=$3)`,[owner,key,title]);
    if (found.rowCount) continue;
    const fields=[owner,title,cat,kind,price,unit,providers[seller][2],description,
      {...details,sampleKey:key,images:images.map(path=>'/'+path+'.webp')}];
    if (old) {
      const original=owners[['cargo','lighting'].includes(key)?'free':'org'];
      const updated=await db.query(`UPDATE listings SET
        (owner_id,title,cat,kind,price,unit,loc,description,details)=($1,$2,$3,$4,$5,$6,$7,$8,$9)
        WHERE owner_id=$10 AND title=$11 AND details='{}'::jsonb AND active AND NOT hidden
        AND NOT EXISTS(SELECT 1 FROM orders WHERE listing_id=listings.id)`,[...fields,original,old]);
      if (updated.rowCount) continue;
    }
    await db.query(`INSERT INTO listings(owner_id,title,cat,kind,price,unit,loc,description,details,created_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now()-$10::int*interval '1 hour')`,[...fields,i*5]);
  }
}

module.exports = {seedMarket};
