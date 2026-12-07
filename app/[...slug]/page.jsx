import {Suspense} from 'react';
import Platform from '../../components/Platform';
export default function Screen(){return <Suspense fallback={<p className="loading">Уншиж байна…</p>}><Platform/></Suspense>}
