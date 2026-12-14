import katex from "katex";

/**
 * Renders a LaTeX string with KaTeX. Invalid input is shown as red source text
 * (throwOnError: false) instead of breaking the page.
 */
export function Formula({ tex, display = false }: { tex: string; display?: boolean }) {
  const html = katex.renderToString(tex, { throwOnError: false, displayMode: display, strict: "ignore" });
  if (!display) return <span dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <div
      className="w-full min-w-0 max-w-full overflow-x-auto py-1 [&_.katex-display]:my-1 [&_.katex-display]:w-max [&_.katex-display]:min-w-full"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
