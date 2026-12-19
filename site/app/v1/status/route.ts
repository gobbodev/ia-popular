import { connection } from "next/server";
import { chatEnabled } from "../../availability";

export async function GET() {
  await connection();
  return Response.json({ chatEnabled: chatEnabled() }, { headers: { "Cache-Control": "no-store" } });
}
