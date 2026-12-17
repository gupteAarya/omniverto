import { catalog } from "../src/tools";
import { validatePlan, planningFields } from "../src/remote-plan";

type Env = {
  APP_ORIGIN: string;
  AI: { run: (id: string, data: unknown) => Promise<{ response: unknown }> };
};
const schema = catalog.map((t) => [t.id, t.label, planningFields(t)]);
export default {
  async fetch(request: Request, env: Env) {
    if (!env.APP_ORIGIN || request.headers.get("Origin") !== env.APP_ORIGIN)
      return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": env.APP_ORIGIN,
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST",
      "Cache-Control": "no-store",
    };
    if (request.method === "OPTIONS")
      return new Response(null, { headers, status: 204 });
    if (
      request.method !== "POST" ||
      request.headers.get("Content-Type") !== "application/json" ||
      Number(request.headers.get("Content-Length") ?? Infinity) > 12000
    )
      return new Response(null, { status: 400, headers });
    const { prompt, kinds, preferred } =
      (await request.json().catch(() => null)) ?? {};
    if (
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.length > 2000 ||
      !Array.isArray(kinds) ||
      kinds.length > 20 ||
      kinds.some((k) => typeof k !== "string" || !/^[a-z0-9]{1,12}$/.test(k))
    )
      return new Response(null, { status: 400, headers });
    try {
      const { response } = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
        messages: [
          {
            role: "system",
            content:
              "Return JSON {steps:[{id,p}]} for requested file operations only. Use string values in p. Return empty steps if unclear. Never include passwords. Tools [id,label,fields with defaults or choices]: " +
              JSON.stringify(schema) +
              (Array.isArray(preferred)
                ? ". Prefer compatible tools among " +
                  preferred
                    .slice(0, 24)
                    .filter((id) => catalog.some((t) => t.id === id))
                    .join(",")
                : ""),
          },
          { role: "user", content: JSON.stringify({ prompt, kinds }) },
        ],
        max_tokens: 700,
        temperature: 0,
        response_format: {
          type: "json_schema",
          json_schema: {
            type: "object",
            properties: {
              steps: {
                type: "array",
                items: {
                  type: "object",
                  properties: { id: { type: "string" }, p: { type: "object" } },
                  required: ["id", "p"],
                },
              },
            },
            required: ["steps"],
          },
        },
      });
      const data =
        typeof response === "string" ? JSON.parse(response) : response;
      validatePlan(data.steps);
      return Response.json(
        {
          steps: data.steps.map(
            ({ id, p }: { id: string; p?: Record<string, string> }) => ({
              id,
              p: p ?? {},
            }),
          ),
        },
        { headers },
      );
    } catch {
      return new Response(null, { status: 503, headers });
    }
  },
};
