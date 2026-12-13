// One content box, in the style of Itay Laevsky's latex-study-summary: a coloured title bar with the
// box type and number ("מושג 2.1: ..."), a lightly tinted body.
import Link from "next/link";
import { Md } from "./Md";
import { BidiText } from "./BidiText";
import { BOX_META, type BoxType } from "@/lib/types";

export function Box({
  kind,
  title,
  md,
  number,
  source,
}: {
  kind: BoxType;
  title: string;
  md: string;
  number?: string;
  source?: { label: string; href?: string };
}) {
  const meta = BOX_META[kind] ?? BOX_META.concept;
  return (
    <section className="sbox" data-kind={kind}>
      <div className="sbox-title">
        {meta.label}
        {number ? ` ${number}` : ""}: <BidiText text={title} />
      </div>
      <div className="sbox-body">
        <Md>{md}</Md>
        {source && (
          <div className="mt-2 text-[12.5px] text-muted">
            {source.href ? (
              <Link href={source.href} className="underline">
                {source.label}
              </Link>
            ) : (
              source.label
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** The colour legend that opens every sheet. */
export function Legend() {
  return (
    <div className="rounded-xl bg-card p-3 ring-1 ring-line">
      <div className="mb-2 text-sm font-semibold text-muted">מקרא</div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
        {(Object.keys(BOX_META) as BoxType[]).map((k) => (
          <div key={k} className="flex items-center gap-2">
            <span className="shrink-0 rounded px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: BOX_META[k].color }}>
              {BOX_META[k].label}
            </span>
            <span className="text-muted">{BOX_META[k].desc}</span>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <span className="shrink-0 rounded px-2 py-0.5 text-[12px] font-bold text-white" style={{ background: "var(--c-widget)" }}>
            ▶ אינטראקטיבי
          </span>
          <span className="text-muted">לגעת ולנסות</span>
        </div>
      </div>
    </div>
  );
}
