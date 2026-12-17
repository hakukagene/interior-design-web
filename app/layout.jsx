import { Manrope, Inter } from 'next/font/google';
import './globals.css';
import './brand.css';
import './motion.css';
import './progress.css';
import './landing.css';
const heading = Manrope({subsets:['latin','cyrillic','cyrillic-ext'],variable:'--font-heading',display:'swap'});
const body = Inter({subsets:['latin','cyrillic','cyrillic-ext'],variable:'--font-body',display:'swap'});
export const metadata = {title: 'INTERIOR CONNECTION', description: 'Интерьер, барилга засвар, тавилга ба үйлчилгээний нэгдсэн платформ'};
export default function RootLayout({children}) {
  return <html lang="mn"><body className={heading.variable+' '+body.variable}>{children}</body></html>;
}

import './shop.css';

import './studio.css';

import './planner.css';

import './comparison.css';

import './tender.css';

import './operations.css';
import './hub.css';
