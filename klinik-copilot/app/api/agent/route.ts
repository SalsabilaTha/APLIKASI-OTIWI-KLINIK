import { runAgent } from "@/lib/agent/loop";

export async function POST(req: Request) {
  const { instruksi } = await req.json();
  // TODO: cek sesi login sebelum menjalankan agen
  return Response.json(await runAgent(instruksi), { status: 501 });
}
