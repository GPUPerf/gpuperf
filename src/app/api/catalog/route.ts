import { CHASSIS, GPUS } from "@/data/catalog";

export const dynamic = "force-static";

export function GET() {
  return Response.json({ gpus: GPUS, chassis: CHASSIS, currency: "EUR", priceNote: "Beispielpreise netto" });
}
