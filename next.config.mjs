import {networkInterfaces} from 'node:os';

let interfaces={};
try{interfaces=networkInterfaces()}catch{// Isolated builds have no LAN adapters.
}
const ownAddresses=Object.values(interfaces).flat().filter(a=>a.family==='IPv4').map(a=>a.address);
const nextConfig = {
 // Dev only: the dev server allows localhost by default. Also allow home-network addresses and every
 // address of this computer. `next dev` may print a virtual adapter's address (Hyper-V, WSL) as its
 // "Network" URL, and Windows changes that address on restart, so it is read here, not written down.
 allowedDevOrigins:['192.168.*.*',...ownAddresses],
 async rewrites(){return [{source:'/api/:path*',destination:(process.env.API_URL||'http://127.0.0.1:4000')+'/api/:path*'}]}
};
export default nextConfig;
