// Markdown as the AI writes it: tables, code blocks (always left-to-right), and LaTeX math.
// Math needs $$...$$ even inline: a single $ is common in SystemVerilog ($display, $strobe) and must
// stay plain text. rehypeStudyText (src/lib/mdBidi.ts) fixes Hebrew/English order, long equations
// and brackets before KaTeX runs.
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { rehypeStudyText } from "@/lib/mdBidi";
import { FitContent } from "./FitContent";

export function Md({ children, className = "", dir }: { children: string; className?: string; dir?: "rtl" | "ltr" | "auto" }) {
  return (
    <FitContent className={`md ${className}`} dir={dir}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: false }]]}
        rehypePlugins={[rehypeStudyText, rehypeKatex]}
        components={{
          table: ({ children }) => (
            <div className="table-wrap">
              <table>{children}</table>
            </div>
          ),
          pre: ({ children }) => <pre dir="ltr">{children}</pre>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </FitContent>
  );
}
