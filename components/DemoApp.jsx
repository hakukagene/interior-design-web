'use client';

import {useEffect,useRef} from 'react';
import {mountDemo} from '../lib/demo';

export default function DemoApp() {
  const root = useRef(null);
  useEffect(() => {
    if (!root.current) return;
    return mountDemo(root.current);
  }, []);
  return (
    <div ref={root}>
      <header>
        <div className="top">
          <div className="logo"><span className="mark">⌑</span><div>INTERIOR<br/>CONNECTION<small>BUILD BETTER TOGETHER</small></div></div>
          <nav id="nav" aria-label="Үндсэн цэс" />
          <select className="role" id="role" aria-label="Demo хэрэглэгчийн эрх" defaultValue="customer">
            <option value="customer">Захиалагч</option>
            <option value="org">Байгууллага</option>
            <option value="free">Freelancer</option>
            <option value="admin">Админ</option>
          </select>
        </div>
        <div className="demo">DEMO · Туршилтын өгөгдөл · Бодит төлбөр, DAN болон банкны холболт хийгдээгүй</div>
      </header>
      <main className="wrap" id="app" />
      <dialog id="dialog" />
      <div id="toast" hidden className="toast" role="status" />
    </div>
  );
}
