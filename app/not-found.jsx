import Link from 'next/link';
export default function Missing(){
 return <main className="wrap content-wrap"><section className="panel">
  <h1>Хуудас олдсонгүй</h1><p>Холбоос өөрчлөгдсөн эсвэл зар идэвхгүй болсон байж магадгүй.</p>
  <div className="actions"><Link className="btn" href="/marketplace">Зах зээл</Link>
  <Link className="btn secondary" href="/providers">Гүйцэтгэгчид</Link><Link className="link" href="/">Нүүр хуудас</Link></div>
 </section></main>
}
