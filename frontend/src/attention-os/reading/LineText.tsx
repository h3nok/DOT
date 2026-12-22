import { memo } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { remarkKeyLines } from "../reader/keyLines";

const WORDS = ["p", "mark", "em", "strong", "code", "del", "span", "math", "semantics", "mrow", "mi", "mo", "mn", "msub", "msup"];

/** A sentence as words: its marks and emphasis stay, its links become text, because the line is itself a control. */
export const LineText = memo(function LineText({ source }: { source: string }) {
  return (
    <ReactMarkdown
      skipHtml
      unwrapDisallowed
      allowedElements={WORDS}
      remarkPlugins={[remarkGfm, remarkMath, remarkKeyLines]}
      rehypePlugins={[rehypeKatex]}
      components={{ p: ({ children }) => <>{children}</> }}
    >
      {source}
    </ReactMarkdown>
  );
});
