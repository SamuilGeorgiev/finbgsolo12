import { serve } from "https://deno.land/std/http/server.ts";

// Secrets are read from environment variables set via Supabase:
//   AZURE_VISION_ENDPOINT (e.g. https://<resource>.services.ai.azure.com/)
//   AZURE_VISION_KEY (Azure AI Foundry primary key)

async function sleep(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

serve(async (req) => {
  try {
    if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
    const { imageBase64, imageUrl, mime = "application/octet-stream" } = await req.json().catch(() => ({}));

    const endpoint = Deno.env.get("AZURE_VISION_ENDPOINT");
    const key = Deno.env.get("AZURE_VISION_KEY");
    if (!endpoint || !key) {
      return new Response("Missing AZURE_VISION_ENDPOINT or AZURE_VISION_KEY", { status: 500 });
    }

    // Azure Form Recognizer - prebuilt invoice model
    const base = endpoint.replace(/\/$/, "");
    const analyzeUrl = `${base}/formrecognizer/documentModels/prebuilt-invoice:analyze?api-version=2023-07-31`;

    let start: Response;
    if (imageUrl) {
      start = await fetch(analyzeUrl, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ urlSource: imageUrl }),
      });
    } else if (imageBase64) {
      const buffer = Uint8Array.from(atob(String(imageBase64)), (c) => c.charCodeAt(0));
      start = await fetch(analyzeUrl, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": key,
          "Content-Type": mime || "application/octet-stream",
        },
        body: buffer,
      });
    } else {
      return new Response("Provide imageBase64 or imageUrl", { status: 400 });
    }

    if (start.status !== 202) {
      const bodyText = await start.text().catch(() => "");
      return new Response(JSON.stringify({ error: "Analyze start failed", status: start.status, body: bodyText }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const opLoc = start.headers.get("Operation-Location") || start.headers.get("operation-location");
    if (!opLoc) return new Response("Missing Operation-Location header", { status: 500 });

    // Poll
    let result: any = null;
    const startTime = Date.now();
    while (true) {
      await sleep(1200);
      const poll = await fetch(opLoc, { headers: { "Ocp-Apim-Subscription-Key": key } });
      const text = await poll.text();
      let body: any = {};
      try { body = text ? JSON.parse(text) : {}; } catch {}
      const status = body?.status || body?.analyzeResult?.status;
      if (poll.ok && (status === "succeeded" || status === "partiallySucceeded")) {
        result = body;
        break;
      }
      if (poll.ok && status === "failed") {
        return new Response(JSON.stringify(body), { status: 500, headers: { "Content-Type": "application/json" } });
      }
      if (Date.now() - startTime > 90_000) {
        return new Response("Timed out waiting for analyze result", { status: 504 });
      }
    }

    const ar = result?.analyzeResult || result || {};

    // Try to create a convenient plain text summary
    let content = "";
    try {
      if (ar?.content && typeof ar.content === "string") {
        content = String(ar.content);
      } else if (Array.isArray(ar?.documents)) {
        for (const doc of ar.documents) {
          if (doc?.fields) {
            for (const k in doc.fields) {
              const f = doc.fields[k];
              const val = (f && (f.value ?? f.content ?? f.text)) ?? "";
              content += `${k}: ${typeof val === "object" ? JSON.stringify(val) : String(val)}\n`;
            }
          }
        }
      }
    } catch {}

    return new Response(JSON.stringify({ analyzeResult: ar, content }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
