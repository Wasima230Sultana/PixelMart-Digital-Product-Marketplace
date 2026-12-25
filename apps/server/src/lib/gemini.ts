import { z } from "zod";
import { loadEnv } from "../config/env.js";
import { logger } from "./logger.js";

const GEMINI_API = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export interface GeminiSuggestion {
  productId: string;
  reason?: string;
}

/** Test seam matching the Stripe gateway pattern. */
export interface GeminiGateway {
  suggest(prompt: string): Promise<GeminiSuggestion[]>;
  answer(prompt: string): Promise<string>;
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
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

/**
 * Server-only Gemini REST client. The API key is read from the environment at
 * call time, sent in a header, and never logged or returned to the browser.
 */
export function createGeminiGateway(apiKey: string, model = DEFAULT_MODEL): GeminiGateway {
  async function generate(
    prompt: string,
    options: { json?: boolean; timeoutMs?: number } = {},
  ): Promise<string> {
    let response: Response;
    try {
      response = await fetch(`${GEMINI_API}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: options.json ? 0.2 : 0.4,
            maxOutputTokens: options.json ? 1024 : 900,
            ...(options.json ? { responseMimeType: "application/json" } : {}),
          },
        }),
        signal: AbortSignal.timeout(options.timeoutMs ?? 12_000),
      });
    } catch {
      logger.warn({ model }, "Gemini request failed");
      throw new Error("Gemini provider unavailable");
    }

    if (!response.ok) {
      logger.warn({ model, status: response.status }, "Gemini rejected the request");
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
    return text;
  }

  return {
    async suggest(prompt: string): Promise<GeminiSuggestion[]> {
      const text = await generate(prompt, { json: true, timeoutMs: 8_000 });
      try {
        const parsed = responseSchema.safeParse(extractJson(text));
        if (!parsed.success) throw new Error("Invalid recommendation shape");
        return parsed.data.items;
      } catch {
        logger.warn({ model }, "Gemini returned unparseable recommendations");
        throw new Error("Gemini returned invalid JSON");
      }
    },

    async answer(prompt: string): Promise<string> {
      const text = await generate(prompt, { timeoutMs: 15_000 });
      const clean = [...text]
        .filter((char) => {
          const code = char.codePointAt(0) ?? 0;
          return code >= 32 || char === "\n" || char === "\r" || char === "\t";
        })
        .join("")
        .replace(/[\r\n\t]+/g, "\n");
      return clean.slice(0, 4000).trim();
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
