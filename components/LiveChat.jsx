'use client';
import { useState, useEffect, useRef } from 'react';
import { Action, upload, post, useData } from './Member';
import { AsyncForm, Field } from './UI';
export default function LiveChat({ peer, order, user }) {
  const url = '/orders/' + order.id + '/messages',
    [data, load, error] = useData(url + '?peer=' + peer);
  const [online, status] = useState(false),
    [typing, setTyping] = useState(false),
    [report, flag] = useState(null),
    [sent, set] = useState(false),
    [key, reset] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    if (!peer || data?.blocked) return;
    let live = true,
      timer,
      retry,
      ws;
    function connect() {
      ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') +
          location.host +
          '/api/live?order=' +
          order.id +
          '&peer=' +
          peer,
      );
      ref.current = ws;
      ws.onopen = () => {
        if (live) load();
      };
      ws.onmessage = (e) => {
        if (!live) return;
        if (e.data === 'typing') {
          setTyping(true);
          clearTimeout(timer);
          timer = setTimeout(() => setTyping(false), 2200);
        } else if (e.data === 'online' || e.data === 'offline') status(e.data === 'online');
        else if (!document.hidden) load();
      };
      ws.onclose = (e) => {
        if (live) {
          status(false);
          if (e.code !== 1008) retry = setTimeout(connect, 5000);
        }
      };
    }
    function visible() {
      if (!document.hidden) load();
    }
    document.addEventListener('visibilitychange', visible);
    connect();
    return () => {
      live = false;
      clearTimeout(timer);
      clearTimeout(retry);
      ws?.close();
      document.removeEventListener('visibilitychange', visible);
    };
  }, [peer, order.id, !!data?.blocked]);
  return (
    <div className="hub">
      <div className="line">
        <span>{typing ? 'Бичиж байна…' : online ? '● Чатад байна' : 'Одоо чатад байхгүй'}</span>
        <Action run={load}>Шинэчлэх</Action>
        <Action
          run={async () => {
            await post('/moderation', { peer, block: !data?.blocked });
            status(false);
            await load();
          }}
        >
          {data?.blocked ? 'Блок гаргах' : 'Блоклох'}
        </Action>
      </div>
      {error && <p className="error">{error}</p>}
      {data?.items?.map((m) => (
        <div className={'msg' + (m.sender_id === user.id ? ' mine' : '')} key={m.id}>
          <b>{m.sender}</b>
          <p>{m.body}</p>
          {m.attachment && (
            <a href={'/api/media/' + m.attachment.id} download={m.attachment.name}>
              {m.attachment.mime.startsWith('image/') ? (
                <img className="chat-photo" alt={m.attachment.name} src={'/api/media/' + m.attachment.id} />
              ) : (
                m.attachment.name + ' · PDF татах'
              )}
            </a>
          )}
          {m.sender_id === user.id ? (
            <small>{m.read_at ? 'Уншсан' : 'Илгээсэн'}</small>
          ) : (
            <button className="link" onClick={() => flag(m.id)}>
              Мэдээлэх
            </button>
          )}
        </div>
      ))}
      {report && (
        <AsyncForm
          label="Мэдээлэх"
          onSave={async (v) => {
            await post('/moderation', { ...v, message: report });
            flag(null);
            set(true);
          }}
        >
          <Field name="reason" label="Шалтгаан" />
        </AsyncForm>
      )}
      {sent && <p>Мэдээллийг хүлээн авлаа.</p>}
      {!data?.blocked && (
        <AsyncForm
          key={key}
          label="Илгээх"
          onSave={async (v) => {
            const file = v.file.size ? await upload(v.file) : null;
            await post(url, { peer, body: v.body.trim(), file: file?.id });
            reset((x) => x + 1);
            await load();
          }}
        >
          <label>
            Мессеж
            <textarea
              name="body"
              maxLength={4000}
              onInput={() => {
                if (ref.current?.readyState === 1) ref.current.send('typing');
              }}
            />
          </label>
          <label>
            Зураг, PDF · 4 МБ
            <input name="file" type="file" accept="image/jpeg,image/png,application/pdf" />
          </label>
        </AsyncForm>
      )}
    </div>
  );
}
