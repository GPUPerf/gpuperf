import { generateSetupScript, validateSetup, type SetupOptions } from "@/lib/setup-script";

export function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const opts: SetupOptions = {
    distro: (p.get("distro") ?? "ubuntu-24.04") as SetupOptions["distro"],
    stack: (p.get("stack") ?? "CUDA") as SetupOptions["stack"],
    docker: p.get("docker") === "1",
    monitoring: p.get("monitoring") === "1",
    hostname: p.get("hostname") || undefined,
  };
  const errors = validateSetup(opts);
  if (errors.length) return Response.json({ errors }, { status: 400 });
  return new Response(generateSetupScript(opts), {
    headers: { "content-type": "text/x-shellscript; charset=utf-8", "content-disposition": 'attachment; filename="gpuperf-setup.sh"' },
  });
}
