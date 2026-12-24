// Checks for the original PDFs kept with a session. Plain module, so it can be tested.
import { createHash } from "node:crypto";

/** Vercel functions take and return at most 4.5 MB. */
export const FILE_MAX_BYTES = 4_000_000;

export const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

/** Why uploaded bytes are not the registered PDF, or null when they are. */
export function fileProblem(data: Uint8Array, expected: { bytes: number; sha256: string }): string | null {
  if (data.length > FILE_MAX_BYTES) return "too large";
  if (data.length !== expected.bytes) return "wrong size";
  if (new TextDecoder("latin1").decode(data.subarray(0, 5)) !== "%PDF-") return "not a PDF";
  if (createHash("sha256").update(data).digest("hex") !== expected.sha256) return "content does not match the registered file";
  return null;
}
