import os from 'node:os';
import dotenv from 'dotenv';

const explicitAppOrigin = process.env.APP_ORIGIN;
const explicitDemoAccess = process.env.DEMO_ACCESS_ENABLED;
dotenv.config();
const port = Number(process.env.PORT || 8080);
const isPrivateIpv4 = (address) => address.startsWith('10.')
  || address.startsWith('192.168.')
  || /^172\.(1[6-9]|2\d|3[01])\./.test(address);
const interfacePriority = (name) => /wi-?fi|wlan|ethernet|en\d|eth\d/i.test(name) ? 0 : 1;

const findLanIp = () => Object.entries(os.networkInterfaces())
  .flatMap(([name, addresses]) => (addresses || []).map((address) => ({ name, ...address })))
  .filter((address) => (address.family === 'IPv4' || address.family === 4) && !address.internal && !address.address.startsWith('169.254.'))
  .sort((left, right) => Number(isPrivateIpv4(right.address)) - Number(isPrivateIpv4(left.address)) || interfacePriority(left.name) - interfacePriority(right.name))[0]?.address || '127.0.0.1';

const lanIp = process.env.LAN_IP || findLanIp();
if (!explicitAppOrigin) process.env.APP_ORIGIN = `http://${lanIp}:${port}`;
if (explicitDemoAccess === undefined && process.env.DEMO_ACCESS_ENABLED === undefined) process.env.DEMO_ACCESS_ENABLED = 'true';

console.log(`Michelada LAN: ${process.env.APP_ORIGIN}`);
if (lanIp === '127.0.0.1') console.warn('No se detectó una IPv4 de red; usa LAN_IP=192.168.x.x si necesitas indicar la interfaz manualmente.');

await import('./server.mjs');
