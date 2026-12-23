import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Serve the standalone demo without loading the platform layout or its global styles.
export const dynamic = 'force-static';

export async function GET() {
  const file = path.join(process.cwd(), 'design-mockups', 'interior-3d.html');
  return new Response(await readFile(file), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex',
    },
  });
}
