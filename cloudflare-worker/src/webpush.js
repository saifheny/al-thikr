// Pure Web Crypto RFC 8291 (aes128gcm) + RFC 8292 (VAPID ES256) Web Push sender
// Works natively in Cloudflare Workers with zero Node.js dependencies.

const te = new TextEncoder();

export function base64UrlEncode(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(str) {
  const clean = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  const binary = atob(clean + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

async function importVapidPrivateKey(publicKeyB64Url, privateKeyB64Url) {
  const rawPub = base64UrlDecode(publicKeyB64Url);
  if (rawPub.length !== 65 || rawPub[0] !== 0x04) {
    throw new Error('Invalid VAPID public key (expected 65-byte uncompressed P-256 point)');
  }
  const x = base64UrlEncode(rawPub.slice(1, 33));
  const y = base64UrlEncode(rawPub.slice(33, 65));
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x,
    y,
    d: privateKeyB64Url,
    ext: true,
  };
  return crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
}

async function createVapidJwt(endpoint, publicKeyB64Url, privateKeyB64Url, subject) {
  const origin = new URL(endpoint).origin;
  const header = base64UrlEncode(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
  const payload = base64UrlEncode(te.encode(JSON.stringify({ aud: origin, exp, sub: subject })));
  const unsigned = `${header}.${payload}`;
  const key = await importVapidPrivateKey(publicKeyB64Url, privateKeyB64Url);
  const sigBuffer = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(unsigned));
  // Web Crypto ECDSA sign returns raw 64-byte IEEE P1363 (r||s), which JWT ES256 expects
  return `${unsigned}.${base64UrlEncode(new Uint8Array(sigBuffer))}`;
}

async function hmacSha256(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, dataBytes);
  return new Uint8Array(sig);
}

async function hkdfExtractAndExpand(salt, ikm, info, length) {
  const prk = await hmacSha256(salt, ikm);
  const input = concatBytes(info, new Uint8Array([0x01]));
  const okm = await hmacSha256(prk, input);
  return okm.slice(0, length);
}

async function encryptPayloadAes128Gcm(plaintextBytes, clientPublicKeyB64, authSecretB64) {
  const uaPublicBytes = base64UrlDecode(clientPublicKeyB64);
  const authSecret = base64UrlDecode(authSecretB64);

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  // Ephemeral application server ECDH P-256 keypair
  const asKeyPair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', asKeyPair.publicKey));
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaPublicKey }, asKeyPair.privateKey, 256)
  );

  // RFC 8291 key schedule
  const keyInfo = concatBytes(te.encode('WebPush: info\0'), uaPublicBytes, asPublicRaw);
  const ikm = await hkdfExtractAndExpand(authSecret, ecdhSecret, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cekInfo = te.encode('Content-Encoding: aes128gcm\0');
  const nonceInfo = te.encode('Content-Encoding: nonce\0');

  const cekBytes = await hkdfExtractAndExpand(salt, ikm, cekInfo, 16);
  const nonceBytes = await hkdfExtractAndExpand(salt, ikm, nonceInfo, 12);

  const cek = await crypto.subtle.importKey('raw', cekBytes, { name: 'AES-GCM' }, false, ['encrypt']);

  // RFC 8188 single-record padding delimiter 0x02
  const padded = concatBytes(plaintextBytes, new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonceBytes, tagLength: 128 }, cek, padded)
  );

  // aes128gcm content coding header: salt(16) || rs(4 BE) || idlen(1) || keyid(65)
  const rs = 4096;
  const header = new Uint8Array(16 + 4 + 1 + asPublicRaw.length);
  header.set(salt, 0);
  header[16] = (rs >>> 24) & 0xff;
  header[17] = (rs >>> 16) & 0xff;
  header[18] = (rs >>> 8) & 0xff;
  header[19] = rs & 0xff;
  header[20] = asPublicRaw.length;
  header.set(asPublicRaw, 21);

  return concatBytes(header, ciphertext);
}

export async function sendWebPush(
  subscription,
  payloadObj,
  { vapidPublicKey, vapidPrivateKey, vapidSubject, ttl = 86400, urgency = 'high', topic }
) {
  const { endpoint, keys } = subscription || {};
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    throw new Error('Invalid PushSubscription object');
  }

  const jwt = await createVapidJwt(endpoint, vapidPublicKey, vapidPrivateKey, vapidSubject);
  const bodyBytes = await encryptPayloadAes128Gcm(
    te.encode(JSON.stringify(payloadObj)),
    keys.p256dh,
    keys.auth
  );

  const headers = {
    Authorization: `vapid t=${jwt}, k=${vapidPublicKey}`,
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(Math.max(0, Math.floor(ttl))),
    Urgency: urgency,
  };
  if (topic) {
    headers.Topic = String(topic).slice(0, 32);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: bodyBytes,
  });

  let errorText = '';
  if (!res.ok) {
    try {
      errorText = (await res.text()).slice(0, 200);
    } catch {
      errorText = '';
    }
  }

  return { ok: res.ok, status: res.status, error: errorText };
}
