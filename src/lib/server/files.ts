// The original PDFs of a session (table study.session_files).
import "server-only";
import { db, must } from "./db";
import { isId } from "../files";

export type SessionFile = { id: string; name: string; bytes: number };

/** Files whose content has arrived. The app keeps working if the table is missing. */
export async function listFiles(sessionId: string): Promise<SessionFile[]> {
  return must(
    await db().from("session_files").select("id, name, bytes").eq("session_id", sessionId).not("data_b64", "is", null).order("created_at"),
  ) as SessionFile[];
}

export async function registeredFile(id: string): Promise<{ bytes: number; sha256: string } | null> {
  if (!isId(id)) return null;
  const rows = must(await db().from("session_files").select("bytes, sha256").eq("id", id).is("data_b64", null).limit(1)) as { bytes: number; sha256: string }[];
  return rows[0] ?? null;
}

export async function saveFile(id: string, data: Buffer): Promise<void> {
  must(await db().from("session_files").update({ data_b64: data.toString("base64") }).eq("id", id).is("data_b64", null));
}

export async function readFile(id: string): Promise<Buffer | null> {
  if (!isId(id)) return null;
  const rows = must(await db().from("session_files").select("data_b64").eq("id", id).not("data_b64", "is", null).limit(1)) as { data_b64: string }[];
  return rows[0] ? Buffer.from(rows[0].data_b64, "base64") : null;
}
