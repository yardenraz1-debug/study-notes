import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { fileProblem, isId } from "../src/lib/files";

const pdf = new TextEncoder().encode("%PDF-1.5 hello");
const sha = (d: Uint8Array) => createHash("sha256").update(d).digest("hex");

test("accepts only the registered PDF bytes", () => {
  assert.equal(fileProblem(pdf, { bytes: pdf.length, sha256: sha(pdf) }), null);
  assert.equal(fileProblem(pdf, { bytes: pdf.length + 1, sha256: sha(pdf) }), "wrong size");
  assert.match(fileProblem(pdf, { bytes: pdf.length, sha256: "0".repeat(64) })!, /does not match/);
  const html = new TextEncoder().encode("<script></script>");
  assert.equal(fileProblem(html, { bytes: html.length, sha256: sha(html) }), "not a PDF");
});

test("file ids are uuids", () => {
  assert.ok(isId("ba9f907b-72c0-404d-a599-898c0e423423"));
  assert.ok(!isId("../../etc"));
});
