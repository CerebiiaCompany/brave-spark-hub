import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createVideoToken, VIDEO_TOKEN_TTL } from "@/lib/video.server";

describe("pase de videollamada", () => {
  it("solo sirve para la sala y la persona indicadas, vence en una hora y va firmado", async () => {
    const keys = { accountSid: "AC123", apiKeySid: "SK456", apiKeySecret: "secreto-de-prueba" };
    const token = await createVideoToken(keys, { room: "CS-CUC-014", identity: "María González" }, 1_000);
    const [h, p, sig] = token.split(".");
    const payload = JSON.parse(Buffer.from(p ?? "", "base64url").toString());
    expect(JSON.parse(Buffer.from(h ?? "", "base64url").toString())).toEqual({ typ: "JWT", alg: "HS256", cty: "twilio-fpa;v=1" });
    expect(payload.grants).toEqual({ identity: "María González", video: { room: "CS-CUC-014" } });
    expect(payload.iss).toBe("SK456");
    expect(payload.sub).toBe("AC123");
    expect(payload.exp - payload.iat).toBe(VIDEO_TOKEN_TTL);
    expect(sig).toBe(createHmac("sha256", keys.apiKeySecret).update(`${h}.${p}`).digest("base64url"));
  });
});
