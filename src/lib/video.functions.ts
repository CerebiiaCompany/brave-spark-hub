import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createVideoToken } from "./video.server";

const input = z.object({
  room: z.string().regex(/^CS-[A-Z]{3}-\d{3}$/),
  identity: z.string().trim().min(2).max(40),
});

/** Entrega el pase para la videollamada de una sala, o avisa que la cuenta de Twilio aún no está conectada. */
export const getVideoToken = createServerFn({ method: "POST" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; token: string } | { ok: false; reason: "sin-conectar" }> => {
    const accountSid = process.env["TWILIO_ACCOUNT_SID"];
    const apiKeySid = process.env["TWILIO_API_KEY_SID"];
    const apiKeySecret = process.env["TWILIO_API_KEY_SECRET"];
    if (!accountSid || !apiKeySid || !apiKeySecret) return { ok: false, reason: "sin-conectar" };
    return { ok: true, token: await createVideoToken({ accountSid, apiKeySid, apiKeySecret }, data) };
  });
