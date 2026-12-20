import { execFile } from "node:child_process";
import { appendFile } from "node:fs/promises";

const quietMs = 10 * 60 * 1000;
let lastNotice = 0;

export async function POST(request: Request) {
  const log = process.env.ASK_REQUEST_LOG;
  if (!log) return new Response("Not Found", { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { path?: unknown };
  const path = typeof body.path === "string" ? body.path.slice(0, 200) : "";
  const at = new Date().toISOString();
  await appendFile(
    log,
    `${JSON.stringify({ at, path, agent: request.headers.get("user-agent")?.slice(0, 160) ?? "" })}\n`,
  );
  if (Date.now() - lastNotice > quietMs && process.platform === "darwin") {
    lastNotice = Date.now();
    const message = `Alguien pidió habilitar «Preguntar» (${path || "sin página"}).`;
    execFile("osascript", [
      "-e",
      `display notification ${JSON.stringify(message)} with title "Doctrina privada" sound name "Glass"`,
    ]);
  }
  return Response.json({ ok: true });
}
