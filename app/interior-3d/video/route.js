export function GET() {
  return new Response(null, {
    status: 307,
    headers: { Location: '/interior-scroll-3d.mp4' },
  });
}
