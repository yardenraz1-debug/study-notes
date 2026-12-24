// The original PDF of a session. GET returns it to the in-app viewer.
// PUT fills a file that was registered in the database first: only the exact bytes (size and sha256)
// of a registered, still empty file are accepted, so nobody can add or replace other content.
import { FILE_MAX_BYTES, fileProblem } from "@/lib/files";
import { readFile, registeredFile, saveFile } from "@/lib/server/files";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  try {
    const data = await readFile((await params).id);
    if (!data) return new Response("הקובץ לא נמצא", { status: 404 });
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  } catch (e) {
    console.error(e);
    return new Response("שגיאה בשרת", { status: 500 });
  }
}

export async function PUT(request: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    if (Number(request.headers.get("content-length") ?? 0) > FILE_MAX_BYTES) return Response.json({ error: "too large" }, { status: 413 });
    const expected = await registeredFile(id);
    if (!expected) return Response.json({ error: "no such file is waiting for content" }, { status: 404 });
    const data = Buffer.from(await request.arrayBuffer());
    const problem = fileProblem(data, expected);
    if (problem) return Response.json({ error: problem }, { status: 422 });
    await saveFile(id, data);
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "server error" }, { status: 500 });
  }
}
