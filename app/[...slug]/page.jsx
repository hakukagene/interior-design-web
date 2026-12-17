import {Suspense} from 'react';
import Platform from '../../components/Platform';
export default function Screen(){return <Suspense fallback={<p className="loading">Уншиж байна…</p>}><Platform/></Suspense>}
import {metadataFor} from '../../lib/seo';
export async function generateMetadata({params}){return metadataFor((await params).slug)}
