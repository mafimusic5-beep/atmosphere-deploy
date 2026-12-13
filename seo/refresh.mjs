import { LANGS } from './core.mjs';

const ids = [...new Set(process.argv.slice(2))];
if (!ids.length || ids.length > 20 || ids.some(id => !/^[1-9][0-9]{0,11}$/.test(id))) {
  throw Error('Pass 1–20 GeoNames IDs');
}
const origin = new URL(process.env.MF_LOCAL_URL || 'http://127.0.0.1:8787');
if (!['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname)) {
  throw Error('MF_LOCAL_URL must use the Meteofact loopback listener');
}
for (const id of ids) {
  const response = await fetch(new URL('/' + LANGS[0] + '/weather/' + id + '/', origin), {
    signal: AbortSignal.timeout(10000),
  });
  console.log(id, response.status, response.url);
  await response.body?.cancel();
  if (!response.ok) process.exitCode = 1;
}
