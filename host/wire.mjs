// One open line to a browser (a WebSocket, as described in RFC 6455). Short text messages go both ways.
// What comes in can be sent by anybody in the world, so everything that is not exactly as it should be ends the line at once.
import { createHash } from 'node:crypto';

const MOST = 8 * 1024;               // letters in one message from a browser. The longest honest one has about 400
const BEHIND = 3 * 1024 * 1024;      // so much may wait to be sent. More means that somebody does not keep up
const TEXT = 1, CLOSE = 8, PING = 9, PONG = 10;

/** Answers a browser that asks for a line. Gives back null, and hangs up, when something is wrong with the question. */
export function openWire(req, socket) {
  const { upgrade = '', connection = '', 'sec-websocket-key': key = '', 'sec-websocket-version': version } = req.headers;
  if (req.method !== 'GET' || upgrade.toLowerCase() !== 'websocket' || !/\bupgrade\b/i.test(connection) || version !== '13' || !/^[A-Za-z0-9+/]{22}==$/.test(key)) { hangUp(socket, '400 Bad Request'); return null; }
  const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  return new Wire(socket);
}
/** No, and why, in the words of HTTP. */
export function hangUp(socket, why) { socket.on('error', () => {}); socket.end(`HTTP/1.1 ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); setTimeout(() => socket.destroy(), 1000).unref(); }

export class Wire {
  /** Set these two: what happens with a message, and when the line is gone. */
  onText = () => {};
  onGone = () => {};

  constructor(socket) {
    this.socket = socket; this.open = true; this.heard = Date.now();
    this.rest = Buffer.alloc(0);      // the beginning of a message whose end is still on its way
    this.parts = null;                // the same for a message in several pieces
    socket.setNoDelay(true); socket.setTimeout(0);
    socket.on('data', (chunk) => { this.heard = Date.now(); try { this.read(chunk); } catch { this.close(1011); } });
    socket.on('error', () => this.gone()); socket.on('close', () => this.gone()); socket.on('end', () => { socket.end(); this.gone(); });
  }

  read(chunk) {
    this.rest = this.rest.length ? Buffer.concat([this.rest, chunk]) : chunk;
    while (this.open && this.rest.length >= 2) {
      const [a, b] = this.rest, last = a & 0x80, kind = a & 0x0f;
      let size = b & 0x7f, at = 2;
      if (a & 0x70 || !(b & 0x80)) return this.close(1002);                // browsers always mix up what they send with a mask
      if (size === 126) { if (this.rest.length < 4) return; size = this.rest.readUInt16BE(2); at = 4; } else if (size === 127) return this.close(1009);
      if (size > MOST) return this.close(1009);
      if (this.rest.length < at + 4 + size) return;                         // the end is not here yet
      const mask = this.rest.subarray(at, at + 4), data = Buffer.from(this.rest.subarray(at + 4, at + 4 + size));
      for (let i = 0; i < size; i++) data[i] ^= mask[i & 3];
      this.rest = this.rest.subarray(at + 4 + size);
      this.take(kind, data, last);
    }
  }
  take(kind, data, last) {
    if (kind >= 8) {
      if (!last || data.length > 125) return this.close(1002);
      if (kind === CLOSE) return this.close(1000);
      if (kind === PING) this.frame(PONG, data); else if (kind !== PONG) this.close(1002);
      return;
    }
    if ((kind === 0) !== !!this.parts || kind > 1) return this.close(kind === 2 ? 1003 : 1002);      // only text, and pieces in the right order
    this.parts = [...(this.parts ?? []), data];
    if (this.parts.length > 16 || this.parts.reduce((n, p) => n + p.length, 0) > MOST) return this.close(1009);
    if (!last) return;
    const text = Buffer.concat(this.parts).toString('utf8');
    this.parts = null;
    this.onText(text);
  }

  frame(kind, data) {
    if (!this.open) return;
    const { length } = data, head = Buffer.alloc(length < 126 ? 2 : length < 65536 ? 4 : 10);
    head[0] = 0x80 | kind;
    if (length < 126) head[1] = length; else if (length < 65536) { head[1] = 126; head.writeUInt16BE(length, 2); } else { head[1] = 127; head.writeBigUInt64BE(BigInt(length), 2); }
    this.socket.write(Buffer.concat([head, data]));
    if (this.socket.writableLength > BEHIND) this.drop();
  }
  /** Sends something, written as JSON. */
  send(what) { this.frame(TEXT, Buffer.from(typeof what === 'string' ? what : JSON.stringify(what))); }
  /** Are you still there? A browser answers this by itself. */
  ping() { this.frame(PING, Buffer.alloc(0)); }

  /** Says goodbye. */
  close(code = 1000) { if (!this.open) return; const data = Buffer.alloc(2); data.writeUInt16BE(code); this.frame(CLOSE, data); this.socket.end(); setTimeout(() => this.socket.destroy(), 1000).unref(); this.gone(); }
  drop() { this.socket.destroy(); this.gone(); }
  gone() { if (!this.open) return; this.open = false; this.rest = Buffer.alloc(0); this.onGone(); }
}
