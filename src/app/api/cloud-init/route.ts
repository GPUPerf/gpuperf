import { generateCloudInit, validateCloudInit, type CloudInitOptions } from "@/lib/cloud-init";

export function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const opts: CloudInitOptions = {
    distro: (p.get("distro") ?? "ubuntu-24.04") as CloudInitOptions["distro"],
    stack: (p.get("stack") ?? "CUDA") as CloudInitOptions["stack"],
    docker: p.get("docker") === "1",
    monitoring: p.get("monitoring") === "1",
    hostname: p.get("hostname") || undefined,
    username: p.get("user") || undefined,
    sshKey: p.get("sshKey") || undefined,
  };
  const errors = validateCloudInit(opts);
  if (errors.length) return Response.json({ errors }, { status: 400 });
  return new Response(generateCloudInit(opts), {
    headers: { "content-type": "text/cloud-config; charset=utf-8", "content-disposition": 'attachment; filename="user-data"' },
  });
}
