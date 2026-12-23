import {Suspense} from 'react';
import Platform from '../../components/Platform';

export const metadata = {title: 'Interior Connection · Өмнөх нүүр', robots: {index: false}};

export default function ClassicHome() {
  return <Suspense fallback={<p className="loading">Уншиж байна…</p>}><Platform classic /></Suspense>;
}
