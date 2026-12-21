import type { Metadata } from 'next';
const titles: Record<string, string> = {
  marketplace: 'Зах зээл',
  services: 'Бараа, үйлчилгээ',
  providers: 'Гүйцэтгэгчид',
  tenders: 'Тендер',
  inspiration: 'Интерьерийн санаа',
  compare: 'Харьцуулах',
  planner: 'Төсөв',
  orders: 'Захиалга',
  projects: 'Миний төслүүд',
  messages: 'Мессеж',
  profile: 'Профайл',
  admin: 'Удирдлага',
  office: 'Байгууллага',
  payments: 'Төлбөр',
  notifications: 'Мэдэгдэл',
  login: 'Нэвтрэх',
  register: 'Бүртгүүлэх',
  progress: 'Ажлын явц',
};
export async function metadataFor([area, id, workId]: string[]): Promise<Metadata> {
  let title = titles[area] || 'Интерьер',
    description = title + ' · Интерьер, засвар, тавилга, зураг төслийн нэгдсэн платформ';
  const visible = ['marketplace', 'services', 'providers', 'inspiration', 'tenders', 'compare'].includes(
    area,
  );
  if (id && /^[a-f0-9-]{36}$/i.test(id) && ['services', 'providers', 'tenders'].includes(area)) {
    try {
      const path = area === 'services' ? 'listings' : area === 'tenders' ? 'public-jobs' : 'providers';
      const r = await fetch((process.env.API_URL || 'http://127.0.0.1:4000') + '/api/' + path + '/' + id, {
        signal: AbortSignal.timeout(2500),
        cache: 'no-store',
      });
      if (r.ok) {
        const result = await r.json();
        const data =
          area === 'providers' && workId
            ? result.portfolio?.find((w: { id?: string }, i: number) => (w.id || String(i)) === workId) ||
              result
            : result;
        title = data.title || data.name || title;
        description = (data.description || data.bio || description).slice(0, 155);
      }
    } catch {}
  }
  return {
    title: title + ' | Interior Connection',
    description,
    robots: { index: visible, follow: visible },
  };
}
