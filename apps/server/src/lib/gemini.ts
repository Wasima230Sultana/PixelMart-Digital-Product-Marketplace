import { z } from "zod";
import { loadEnv } from "../config/env.js";
import { logger } from "./logger.js";

const GEMINI_API = "https://generativelanguage.googleapis.com/v1beta/models";

export interface GeminiSuggestion {
  productId: string;
  reason?: string;
}

/** Test seam matching the Stripe gateway pattern. */
export interface GeminiGateway {
  suggest(prompt: string): Promise<GeminiSuggestion[]>;
}

const responseSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        reason: z.string().trim().max(140).optional(),
      }),
    )
    .max(20),
});

function extractJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

/**
 * Server-only Gemini REST client. The API key is read from the environment at
 * call time, sent in a header, and never logged or returned to the browser.
 */
export function createGeminiGateway(apiKey: string, model = "gemini-2.5-flash"): GeminiGateway {
  return {
    async suggest(prompt: string): Promise<GeminiSuggestion[]> {
      let response: Response;
      try {
        response = await fetch(
          `${GEMINI_API}/${encodeURIComponent(model)}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
            }),
            signal: AbortSignal.timeout(8_000),
          },
        );
      } catch {
        logger.warn({ model }, "Gemini recommendation request failed");
        throw new Error("Gemini provider unavailable");
      }

      if (!response.ok) {
        logger.warn({ model, status: response.status }, "Gemini rejected the recommendation request");
        throw new Error("Gemini rejected the request");
      }

      const body = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = body.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim();

      if (!text) throw new Error("Gemini returned no content");

      try {
        const parsed = responseSchema.safeParse(extractJson(text));
        if (!parsed.success) throw new Error("Invalid recommendation shape");
        return parsed.data.items;
      } catch {
        logger.warn({ model }, "Gemini returned unparseable recommendations");
        throw new Error("Gemini returned invalid JSON");
      }
    },
  };
}

let testGateway: GeminiGateway | undefined;
export function setGeminiGatewayForTests(gateway: GeminiGateway | undefined): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("Gemini gateway can only be overridden in test mode");
  }
  testGateway = gateway;
}

export function getGeminiGateway(): GeminiGateway | undefined {
  if (testGateway) return testGateway;
  const key = loadEnv().GEMINI_API_KEY;
  return key ? createGeminiGateway(key, loadEnv().GEMINI_MODEL) : undefined;
}

/** Ensures the key is present before making a live Gemini call. */
export function requireGeminiKey(): string {
  return requireEnv("GEMINI_API_KEY");
}
