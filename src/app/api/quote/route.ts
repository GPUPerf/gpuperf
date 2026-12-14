import { buildQuote } from "@/lib/configurator";

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json({ error: "Ungültiges JSON" }, { status: 400 }); }
  const b = body as Record<string, unknown>;
  if (typeof b?.chassisId !== "string" || typeof b?.gpuId !== "string" || typeof b?.gpuCount !== "number")
    return Response.json({ error: "Erwartet: chassisId (string), gpuId (string), gpuCount (number)" }, { status: 400 });
  try {
    return Response.json(buildQuote({ chassisId: b.chassisId, gpuId: b.gpuId, gpuCount: b.gpuCount }));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 422 });
  }
}
