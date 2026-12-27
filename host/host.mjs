// The program that you start with "Host Archipelago". It gets the game ready, opens it in your browser, and waits for your friends.
// As long as its window is open, they can play. The rest is in: pack.mjs (packs the game), server.mjs (hands it out), wire.mjs (the lines to the browsers),
// lobby.mjs (who is there, and the password), and table.mjs (the match).
import { spawn } from 'node:child_process';
import dgram from 'node:dgram';
import { format } from 'node:util';
import { Worker } from 'node:worker_threads';
import { startServer } from './server.mjs';

// The door through which your friends come in. Your router has to forward this port (TCP) to this computer. No known service uses it (it lies in a part of the list of
// ports that has not been given to anybody). If you change it here, change PORT in scripts/lobby.js too.
export const PORT = 29429;

/** The address of this computer in your home: the one that would be used for the way to the internet. Nothing is sent for this. */
const homeAddress = () => new Promise((done) => {
  const s = dgram.createSocket('udp4'), end = (address) => { s.close(); done(address); };
  s.once('error', () => end('')); s.connect(53, '192.0.2.1', () => end(s.address().address));
});
const open = (url) => { const [what, ...more] = process.platform === 'win32' ? ['cmd', '/c', 'start', '""', url] : [process.platform === 'darwin' ? 'open' : 'xdg-open', url]; spawn(what, more, { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).on('error', () => {}).unref(); };

// One click into this window marks something in it, and as long as something is marked, Windows lets everybody wait who wants to write there. The match would stand still for all.
// So a helper with a thread of its own does the writing, and only the helper has to wait
const pen = new Worker("const { parentPort } = require('node:worker_threads'), { writeSync } = require('node:fs'); parentPort.on('message', (text) => { try { writeSync(1, text); } catch {} });", { eval: true });
pen.on('error', () => {}).unref();
const say = (text) => pen.postMessage(`${new Date().toTimeString().slice(0, 5)}  ${text}\n`);

const [major, minor] = process.versions.node.split('.').map(Number), here = `http://localhost:${PORT}`, quiet = process.argv.includes('--no-browser');
if (major < 22 || (major === 22 && minor < 7)) { console.log(`This needs Node.js 22.7 or newer, and you have ${process.versions.node}. You find it at https://nodejs.org`); process.exit(1); }
console.log('\n  ARCHIPELAGO, for you and your friends\n\n  One moment, the game is being packed ...');
try {
  const home = await homeAddress(), { lobby, stop } = await startServer({ port: PORT, say, links: (port) => ({ lan: home || 'the address of this computer', near: home ? `http://${home}:${port}` : '' }) });
  console.log(`
  You:                       ${here}   (opens by itself)
  Friends in your house:     ${lobby.links.near || 'no network was found'}
  Friends on the internet:   http://<your address on the internet>:${PORT}
                             Your router has to forward port ${PORT} (TCP) to ${lobby.links.lan}.

  Leave this window open while you play. Closing it ends the match for everybody.
`);
  // A mistake somewhere in here must not end the evening for everybody. It is written down, and the match goes on
  for (const kind of ['uncaughtException', 'unhandledRejection']) process.on(kind, (e) => say(`Something went wrong, but the match goes on: ${e?.stack ?? e}`));
  for (const kind of ['log', 'warn', 'error']) console[kind] = (...all) => pen.postMessage(`${format(...all)}\n`);
  if (!quiet) open(here);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { stop(); setTimeout(() => process.exit(0), 200); });
} catch (e) {
  if (e.code === 'EADDRINUSE') {
    const other = await fetch(`${here}/hi`, { signal: AbortSignal.timeout(2000) }).then((r) => r.json()).catch(() => null);
    if (other && 'open' in other) { console.log('\n  It is running already, in another window. Its page opens again.'); if (!quiet) open(here); } else console.log(`\n  Another program uses port ${PORT}. Close it, or change PORT in host/host.mjs and in scripts/lobby.js.`);
  } else console.log(`\n  That did not work: ${e.message}`);
  process.exit(1);
}
