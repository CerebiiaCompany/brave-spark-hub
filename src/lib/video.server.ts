// Videollamada de las salas: crea el pase temporal de Twilio Video (solo en el servidor).
const b64url = (input: string | Uint8Array) => {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export const VIDEO_TOKEN_TTL = 60 * 60;

/** Pase firmado que solo sirve para una sala y una persona, y vence en una hora. */
export async function createVideoToken(
  keys: { accountSid: string; apiKeySid: string; apiKeySecret: string },
  input: { room: string; identity: string },
  now = Math.floor(Date.now() / 1000),
) {
  const header = { typ: "JWT", alg: "HS256", cty: "twilio-fpa;v=1" };
  const payload = {
    jti: `${keys.apiKeySid}-${now}`, iss: keys.apiKeySid, sub: keys.accountSid, iat: now, exp: now + VIDEO_TOKEN_TTL,
    grants: { identity: input.identity, video: { room: input.room } },
  };
  const body = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(keys.apiKeySecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  return `${body}.${b64url(sig)}`;
}
