// The original PDF of a session, drawn inside the app.
import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { PdfViewer } from "@/components/PdfViewer";
import { listFiles } from "@/lib/server/files";
import { isId } from "@/lib/files";

export const dynamic = "force-dynamic";

export default async function PdfPage({ params }: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await params;
  if (!isId(id) || !isId(file)) notFound();
  let found;
  try {
    found = (await listFiles(id)).find((f) => f.id === file);
  } catch (e) {
    return (
      <main>
        <TopBar back={`/s/${id}`} title="PDF" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  if (!found) notFound();
  return (
    <main className="pdf-page">
      <TopBar back={`/s/${id}`} title={<bdi>{found.name.replace(/\.pdf$/i, "")}</bdi>} />
      <PdfViewer url={`/api/files/${found.id}`} />
    </main>
  );
}
