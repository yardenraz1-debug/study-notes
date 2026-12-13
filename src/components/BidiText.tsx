// Plain text (titles) with English runs isolated, so "2-DOF" does not turn into "DOF-2" in Hebrew.
import { Fragment } from "react";
import { splitLatin } from "@/lib/mdBidi";

export function BidiText({ text }: { text: string }) {
  return (
    <>
      {splitLatin(text).map((p, i) =>
        p.latin ? (
          <bdi key={i} dir="ltr">
            {p.text}
          </bdi>
        ) : (
          <Fragment key={i}>{p.text}</Fragment>
        ),
      )}
    </>
  );
}
