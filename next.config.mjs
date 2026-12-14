const nextConfig = {
 // Dev only: the dev server allows localhost by default. Also allow 127.0.0.1 and
 // home-network addresses such as http://192.168.0.251:3000 (phones, other computers).
 allowedDevOrigins:['127.0.0.1','192.168.*.*'],
 async rewrites(){return [{source:'/api/:path*',destination:(process.env.API_URL||'http://127.0.0.1:4000')+'/api/:path*'}]}
};
export default nextConfig;
