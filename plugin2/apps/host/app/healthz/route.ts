import { getHost } from "@/boot";

export async function GET(): Promise<Response> {
  const { health } = await getHost();
  const report = await health.check();
  const httpStatus = report.status === "fail" ? 503 : 200;
  return new Response(JSON.stringify(report, null, 2), {
    status: httpStatus,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
  });
}
