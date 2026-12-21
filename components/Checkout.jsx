'use client';
import Link from 'next/link';
import { createContext, useContext, useEffect, useState } from 'react';
import { api, money } from '../lib/api';
import { withNext } from '../lib/session';
import { post, Action } from './Member';
import { AsyncForm, Field } from './UI';
import { Photo } from './designs/shared';

const Cart = createContext(null);
export const useCart = () => useContext(Cart);
export function CartProvider({ user, guest, loadGuest, saveGuest, children }) {
  const [data, set] = useState(null),
    [error, err] = useState(''),
    [busy, wait] = useState(false);
  const account = user?.role === 'customer';
  useEffect(() => {
    if (!account) return;
    let live = true;
    async function sync() {
      let c = await api('/cart');
      if (!live) return;
      const initial = loadGuest();
      if (initial.length) {
        const items = [...c.items];
        for (const row of initial) {
          const old = items.find((i) => i.id === row.id && i.options === row.options);
          if (old) old.qty = Math.max(row.qty, old.qty);
          else items.push(row);
        }
        c = await post('/cart', { revision: c.revision, items });
        saveGuest([]);
      }
      if (live) set(c);
    }
    sync().catch((e) => {
      if (live) err(e.message);
    });
    return () => {
      live = false;
    };
  }, [account]);
  const replace = async (items) => {
    if (!account) return saveGuest(items);
    if (!data || busy) return;
    wait(true);
    err('');
    try {
      set(await post('/cart', { items, revision: data.revision }));
    } catch (e) {
      err(e.message);
      if (e.status === 409) set(await api('/cart').catch(() => null));
    } finally {
      wait(false);
    }
  };
  return (
    <Cart.Provider
      value={{
        user,
        cart: account ? data?.items || [] : guest,
        revision: data?.revision,
        replace,
        busy: busy || (account && !data),
        clear: (revision) => set({ revision, items: [] }),
      }}
    >
      {error && (
        <p role="alert" className="error">
          {error} <button onClick={() => location.reload()}>Шинэчлэх</button>
        </p>
      )}
      {children}
    </Cart.Provider>
  );
}

export function Checkout({ items, order }) {
  const { user, cart, revision, replace, busy, clear } = useCart();
  const [pickup, pick] = useState(false),
    [code, coupon] = useState(''),
    [quote, set] = useState(null),
    [orders, done] = useState([]),
    [sending, send] = useState(false),
    [error, err] = useState('');
  const rows = cart.map((row) => ({ ...row, item: items.find((i) => i.id === row.id) }));
  const request = { revision, pickup, code };
  const ready =
    quote && quote.revision === revision && quote.pickup === pickup && quote.code === code
      ? quote.data
      : null;
  const total = rows.reduce((sum, r) => sum + (r.item?.price || 0) * r.qty, 0);
  const disabled = busy || sending;
  function edit(index, qty) {
    set(null);
    replace(
      qty == null
        ? cart.filter((_, i) => index !== i)
        : cart.map((r, i) => (i === index ? { ...r, qty } : r)),
    );
  }
  async function submit(e) {
    e.preventDefault();
    err('');
    send(true);
    try {
      if (!ready) {
        set({ ...request, data: await post('/cart/quote', request) });
        return;
      }
      const values = Object.fromEntries(new FormData(e.currentTarget));
      const result = await post('/cart/checkout', { ...request, ...values, quote: ready });
      done(result.orders);
      clear(result.revision);
    } catch (x) {
      err(x.message);
      set(null);
    } finally {
      send(false);
    }
  }
  if (orders.length)
    return (
      <section className="shop-box">
        <h2>Захиалга илгээгдлээ</h2>
        <p>Бараа тус бүрийн явцыг доорх холбоосоор хянана.</p>
        {orders.map((o) => (
          <p key={o.id}>
            <Link className="link" href={'/orders/' + o.id}>
              {o.title} →
            </Link>
          </p>
        ))}
      </section>
    );
  if (!rows.length) return <p className="shop-box">{busy ? 'Уншиж байна…' : 'Таны сагс хоосон байна.'}</p>;
  return (
    <section className="store-layout">
      <div className="shop-box">
        <h2>Миний сагс · {rows.length}</h2>
        {rows.map(({ item, qty, options }, i) => (
          <div className="shop-row" key={i}>
            {item && (
              <div className="store-thumb">
                <Photo cat={item.cat} src={item.details?.images?.[0]} />
              </div>
            )}
            <div>
              <strong>{item?.title || 'Зар идэвхгүй'}</strong>
              <p>
                {item?.provider} · {options}
              </p>
              {item && (
                <small>
                  {money(item.price)} / ш ·{' '}
                  {item.details?.deliveryFee != null
                    ? 'Хүргэлт ' +
                      money(item.details.deliveryFee) +
                      ' · ' +
                      item.details.deliveryDays +
                      ' хоног'
                    : 'Өөрөө авна'}
                </small>
              )}
            </div>
            <input
              aria-label="Тоо хэмжээ"
              type="number"
              step="1"
              disabled={disabled}
              min="1"
              max={item?.details?.stock ?? 1000000}
              value={qty}
              onChange={(e) => edit(i, Math.min(1000000, Math.max(1, Math.floor(+e.target.value))))}
            />
            {item && (
              <>
                <b>{money(qty * item.price)}</b>
                {qty > item.details?.stock ? (
                  <span>Үлдэгдэл хүрэлцэхгүй</span>
                ) : (
                  <Link href={order(item.id, qty, options)}>Тусад нь хүсэлт өгөх →</Link>
                )}
              </>
            )}
            <button disabled={disabled} onClick={() => edit(i, null)}>
              Хасах
            </button>
          </div>
        ))}
      </div>
      <form className="shop-box store-summary" onSubmit={submit}>
        <h3>Захиалгын дүн</h3>
        <strong>{money(total)}</strong>
        {user?.role === 'customer' ? (
          <>
            <label>
              Хүлээн авах хэлбэр
              <select
                disabled={sending}
                value={pickup ? 'take' : 'ship'}
                onChange={(e) => pick(e.target.value === 'take')}
              >
                <option value="ship">Хаягаар хүргүүлэх</option>
                <option value="take">Өөрөө очиж авах</option>
              </select>
            </label>
            <label>
              Купон
              <input
                disabled={sending}
                maxLength="40"
                value={code}
                placeholder="Код байвал оруулна уу"
                onChange={(e) => coupon(e.target.value)}
              />
            </label>
            <small>Хүргэлтийн үнийг өөр өөр бараа тус бүрд нэг удаа тооцно.</small>
            {ready && (
              <>
                {ready.lines.map((l) => (
                  <div key={l.id}>
                    <b>
                      {l.title} · {l.qty} ш
                    </b>
                    <p>
                      {pickup ? 'Өөрөө авна' : 'Хүргэлт ' + money(l.fee) + ' · ' + l.days + ' хоног'}
                      {l.saving > 0 && ' · Хөнгөлөлт −' + money(l.saving)}
                    </p>
                  </div>
                ))}
                <h3>Нийт {money(ready.total)}</h3>
                {!pickup && (
                  <label>
                    Дэлгэрэнгүй хаяг
                    <textarea
                      name="address"
                      required
                      minLength={5}
                      maxLength={300}
                      placeholder="Дүүрэг, хороо, байр, орц, тоот"
                    />
                  </label>
                )}
                <label>
                  Утас
                  <input
                    required
                    name="phone"
                    type="tel"
                    defaultValue={user.phone || ''}
                    placeholder="8 оронтой дугаар"
                  />
                </label>
                <small>Захиалгыг бараа бүрээр худалдагчид илгээнэ. Энэ алхамд төлбөр суутгахгүй.</small>
              </>
            )}
            <button className="btn" disabled={disabled || rows.some((r) => !r.item)}>
              {ready ? 'Бүгдийг захиалах' : 'Нийт дүн шалгах'}
            </button>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </>
        ) : user ? (
          <p>Захиалагчийн эрхээр нэвтэрнэ үү.</p>
        ) : (
          <Link className="btn" href={withNext('/login', '/marketplace?basket=1')}>
            Нэвтэрч захиалах
          </Link>
        )}
      </form>
    </section>
  );
}

export function Shipment({ order, owner, user, load }) {
  const s = order.shipment,
    [tracking, track] = useState(''),
    [saved, save] = useState(false);
  const steps = [
    'Илгээсэн',
    'Баталгаажсан',
    s.pickup ? 'Авахад бэлэн' : 'Хүргэлтэд гарсан',
    'Хүлээн авсан',
  ];
  const next = owner ? s.step === 2 : order.target_id === user.id && s.step < 2;
  return (
    <section className="panel store-summary">
      <h2>{s.pickup ? 'Өөрөө очиж авах' : 'Хүргэлтийн явц'}</h2>
      <ol className="store-steps">
        {steps.map((t, i) => (
          <li key={t} data-done={i <= s.step}>
            <b>{t}</b>
            {s.times[i] && <small>{new Date(s.times[i]).toLocaleString('mn-MN')}</small>}
          </li>
        ))}
      </ol>
      <p>
        {s.address} · {s.phone}
      </p>
      <p>
        {s.qty} ш × {money(s.price)} · Хөнгөлөлт {money(s.saving)} · Хүргэлт {money(s.fee)}
        {!s.pickup && ' · ' + s.days + ' хоног'}
      </p>
      {s.tracking && <p>{s.tracking}</p>}
      {next && (
        <>
          {s.step === 1 && (
            <label>
              Хүргэлт, авах заавар
              <input maxLength="150" value={tracking} onChange={(e) => track(e.target.value)} />
            </label>
          )}
          <Action
            primary
            run={async () => {
              await post('/shipments/' + order.id, { step: s.step, tracking });
              await load();
            }}
          >
            {
              ['Захиалга батлах', s.pickup ? 'Бэлэн болсныг мэдэгдэх' : 'Хүргэлтэд гаргах', 'Хүлээн авлаа'][
                s.step
              ]
            }
          </Action>
        </>
      )}
      {owner &&
        s.step === 3 &&
        (saved ? (
          <p role="status">Үнэлгээ хадгалагдлаа.</p>
        ) : (
          <AsyncForm
            label="Барааг үнэлэх"
            onSave={async (v) => {
              await post('/product-reviews/' + order.id, v);
              save(true);
            }}
          >
            <Field name="stars" label="Үнэлгээ" options={['5', '4', '3', '2', '1']} />
            <Field label="Сэтгэгдэл" name="body" type="textarea" max={800} />
          </AsyncForm>
        ))}
    </section>
  );
}
export function Coupon({ id }) {
  const [msg, set] = useState('');
  return (
    <details className="panel">
      <summary>Купон удирдах</summary>
      <AsyncForm
        label="Купон хадгалах"
        onSave={async (v) => {
          await post('/coupons/' + id, v);
          set('Купон шинэчлэгдлээ.');
        }}
      >
        <Field name="code" label="Код" max={40} />
        <Field type="number" name="discount" label="Хөнгөлөлт (%)" min={1} max={100} />
      </AsyncForm>
      <Action
        run={async () => {
          await post('/coupons/' + id, { remove: true });
          set('Купон устлаа.');
        }}
      >
        Купон устгах
      </Action>
      <p role="status">{msg}</p>
    </details>
  );
}
