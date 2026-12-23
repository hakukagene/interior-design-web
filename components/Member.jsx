'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';
import { AsyncForm, Field, Heading, ButtonLink } from './UI';

export const post = (path, body, method = 'POST') => api(path, { method, body });
export function useData(path) {
  const [data, set] = useState(null),
    [error, err] = useState('');
  const reload = () =>
    api(path)
      .then((v) => {
        set(v);
        err('');
      })
      .catch((e) => err(e.message));
  useEffect(() => {
    let live = true;
    set(null);
    err('');
    if (path)
      api(path)
        .then((v) => {
          if (live) set(v);
        })
        .catch((e) => {
          if (live) err(e.message);
        });
    return () => {
      live = false;
    };
  }, [path]);
  return [data, reload, error, set];
}
export function Action({ children, run, primary = false }) {
  const [busy, set] = useState(false),
    [error, err] = useState('');
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className={'btn small' + (primary ? '' : ' secondary')}
        onClick={async () => {
          set(true);
          err('');
          try {
            await run();
          } catch (e) {
            err(e.message);
          } finally {
            set(false);
          }
        }}
      >
        {busy ? 'Түр хүлээнэ үү…' : children}
      </button>
      {error && (
        <span role="alert" className="error">
          {error}
        </span>
      )}
    </>
  );
}
export async function upload(file, pub = false) {
  if (!file?.size || file.size > 4194304) throw Error('4 МБ хүртэл файл сонгоно уу');
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(Error('Файл уншиж чадсангүй'));
    reader.readAsDataURL(file);
  });
  return post('/media', { data, name: file.name, public: pub });
}
export function Picture({ onSave }) {
  const [error, err] = useState(''),
    [busy, set] = useState(false);
  return (
    <label>
      Зураг оруулах · PNG, JPG (4 МБ)
      <input
        type="file"
        disabled={busy}
        accept="image/jpeg,image/png"
        onChange={async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          set(true);
          err('');
          try {
            await onSave(await upload(f, true), e.target);
          } catch (x) {
            err(x.message);
          } finally {
            set(false);
          }
        }}
      />
      {busy && 'Илгээж байна…'}
      {error && <span className="error">{error}</span>}
    </label>
  );
}
function Code({ purpose, onDone, channels }) {
  const [sent, set] = useState(null),
    [done, finish] = useState(false);
  const [seconds,tick]=useState(0);
  useEffect(()=>{
    if(!sent)return;
    const until=Date.now()+60000;
    const timer=setInterval(()=>{const n=Math.max(0,Math.ceil((until-Date.now())/1000));tick(n);if(!n)clearInterval(timer)},1000);
    return ()=>clearInterval(timer);
  },[sent]);
  if (done) return <p role="status">Нууц үг шинэчлэгдлээ. Дахин нэвтэрнэ үү.</p>;
  return (
    <AsyncForm
      key={sent ? 'code' : 'address'}
      label={sent ? 'Баталгаажуулах' : 'Код авах'}
      onSave={async (v) => {
        if (!sent) {
          await post('/auth/code', { ...v, purpose });
          tick(60);set(v);
          return;
        }
        const r = await post('/auth/redeem', { ...sent, ...v, purpose });
        if (purpose === 'reset') finish(true);
        else onDone(r);
      }}
    >
      {sent ? (
        <>
          <p>10 минутын дотор кодоо оруулна уу.</p>
          <label>6 оронтой код<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label>
          {purpose === 'reset' && <Field label="Шинэ нууц үг" name="password" type="password" />}
          <button className="link" type="button" disabled={seconds>0} onClick={() => set(null)}>
            Дахин авах {seconds>0?'('+seconds+' сек)':''}
          </button>
        </>
      ) : purpose === 'verify' ? (
        <p>Имэйл хаяг руу код илгээнэ.</p>
      ) : (
        <Field label={purpose==='phone'||!channels?.email?'Утас (+976…)':channels.sms?'Имэйл эсвэл утас (+976…)':'Имэйл'} name="address" />
      )}
    </AsyncForm>
  );
}
export function AccessOptions({ onDone }) {
  const [opt,reload,error] = useData('/auth/options');
  if(error)return <p role="alert">Нэвтрэх бусад сонголтыг ачаалж чадсангүй. <button type="button" className="link" onClick={()=>reload()}>Дахин оролдох</button></p>;
  if (!opt) return null;
  return (
    <div className="hub">
      {opt.google && (
        <a className="btn secondary" href="/api/auth/google">
          Google-ээр нэвтрэх
        </a>
      )}
      <details>
        <summary>Утасны дугаараар бүртгүүлэх, нэвтрэх</summary>
        {opt.sms ? <Code purpose="phone" onDone={onDone} /> : 'SMS үйлчилгээ идэвхгүй байна.'}
      </details>
      <details>
        <summary>Нууц үг мартсан уу?</summary>
        {opt.email || opt.sms ? <Code purpose="reset" channels={opt} /> : 'Код илгээх үйлчилгээ идэвхгүй байна.'}
        {opt.support&&<p><a href={'mailto:'+opt.support}>Тусламж авах · {opt.support}</a></p>}
      </details>
    </div>
  );
}
export function Favorite({ item, kind }) {
  const [data, , error, set] = useData('/favorites');
  if (error || !data) return null;
  const remove = data.some((x) => x.kind === kind && x.item === item);
  return (
    <Action run={async () => set(await post('/favorites', { item, kind, remove }))}>
      {remove ? '♥ Хадгалснаас хасах' : '♡ Бүртгэлдээ хадгалах'}
    </Action>
  );
}
async function push(key) {
  if (!('PushManager' in window)||!('Notification' in window)||!('serviceWorker' in navigator) || !key || (await Notification.requestPermission()) !== 'granted')
    throw Error('Push зөвшөөрөл эсвэл тохиргоо дутуу');
  await navigator.serviceWorker.register('/notifications-sw.js');
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
  await post('/notices', { subscription });
}
export function Member({ user: u, onUser }) {
  const [saved, reload, error] = useData('/favorites'),
    [opt] = useData('/auth/options');
  const [message, set] = useState('');
  const update = async (b) => onUser(await post('/account', b, 'PATCH'));
  return (
    <section className="hub panel">
      <Heading title="Бүртгэл ба мэдэгдэл" />
      <p>
        Ажилтны дугаар · <code>{u.id}</code>
      </p>
      {u.avatar && <img alt="Миний зураг" className="portrait" src={u.avatar} />}
      <Picture onSave={(f) => update({ action: 'avatar', id: f.id })} />
      {u.verified_email ? (
        <b>Имэйл баталгаажсан</b>
      ) : u.phone ? (
        <b>{u.phone} · Баталгаажсан</b>
      ) : opt?.email ? (
        <Code purpose="verify" onDone={onUser} />
      ) : (
        <p>Имэйл баталгаажуулах үйлчилгээ идэвхгүй.</p>
      )}
      <AsyncForm
        label="Мэдэгдэл хадгалах"
        onSave={async (v) => {
          if (v.push) await push(opt?.push);
          await update({ email: !!v.email, push: !!v.push });
          set('Тохиргоо хадгалагдлаа');
        }}
      >
        <label className="tick">
          <input
            type="checkbox"
            name="email"
            disabled={!u.verified_email || !opt?.email}
            defaultChecked={u.prefs?.email}
          />
          Имэйлээр авах
        </label>
        <label className="tick">
          <input type="checkbox" name="push" disabled={!opt?.push} defaultChecked={u.prefs?.push} />
          Хөтчөөр мэдэгдэл авах
        </label>
        {message}
      </AsyncForm>
      <div className="actions">
        <ButtonLink href="/orders" secondary>
          Захиалгын түүх
        </ButtonLink>
        <ButtonLink href="/office" secondary>
          Байгууллага
        </ButtonLink>
      </div>
      <h3>Хадгалсан бараа, гүйцэтгэгчид</h3>
      {error || (!saved?.length && <p>Хадгалсан зүйл байхгүй.</p>)}
      {saved?.map((x) => (
        <div className="line" key={x.item}>
          {x.title ? (
            <Link className="link" href={(x.kind === 'company' ? '/providers/' : '/services/') + x.item}>
              {x.title}
            </Link>
          ) : (
            'Нийтэд харагдахгүй'
          )}
          <Action
            run={async () => {
              await post('/favorites', { ...x, remove: true });
              await reload();
            }}
          >
            Хасах
          </Action>
        </div>
      ))}
      <details>
        <summary>Бүртгэл устгах</summary>
        <p>
          Профайл, хадгалсан зүйлс, төлөвлөгөөг устгаж, захиалга, төлбөр, харилцааны түүхийг хадгална. Утас,
          Google-ээр бүртгүүлсэн бол нууц үг сэргээх үйлдлээр нууц үг тохируулна уу.
        </p>
        <AsyncForm
          label="Бүртгэлээ устгах"
          onSave={async (v) => {
            await post('/account', { ...v, action: 'remove' }, 'PATCH');
            location.assign('/');
          }}
        >
          <Field name="password" label="Нууц үг" type="password" />
          <Field name="confirm" label="УСТГАХ гэж бичнэ үү" />
        </AsyncForm>
      </details>
    </section>
  );
}
export function Notifications() {
  const [data, reload, error] = useData('/notices');
  return (
    <section className="hub panel">
      <Heading
        title="Мэдэгдэл"
        action={
          <Action
            run={async () => {
              await post('/notices', {});
              await reload();
            }}
          >
            Бүгдийг уншсан
          </Action>
        }
      />
      {error || (!data?.length && 'Мэдэгдэл алга.')}
      {data?.map((n) => (
        <Link className="line" key={n.id} href={n.href}>
          <span>
            {!n.seen && '● '}
            {n.body}
          </span>
          <small>{new Date(n.created_at).toLocaleString('mn')}</small>
        </Link>
      ))}
    </section>
  );
}
