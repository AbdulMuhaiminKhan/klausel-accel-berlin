// Reads a PDF in the browser. A PDF with a text layer gives its text directly (fast, no model needed
// for reading); a scanned PDF is rendered to page images that Nemotron VL then reads.
"use client";

// Text PDFs are cheap to read, so long leases are read in full; scans become images for
// Nemotron VL, which the check route caps at 6 pages.
const MAX_TEXT_PAGES = 40;
const MAX_SCAN_PAGES = 6;

export async function readPdf(file: File): Promise<{ text: string; images: string[]; pages: number }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = Math.min(doc.numPages, MAX_TEXT_PAGES);

  const texts: string[] = [];
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let line = "";
    const lines: string[] = [];
    for (const item of content.items as { str?: string; hasEOL?: boolean }[]) {
      line += item.str ?? "";
      if (item.hasEOL) {
        lines.push(line);
        line = "";
      }
    }
    if (line) lines.push(line);
    texts.push(lines.join("\n"));
  }
  // PDFs wrap lines at the page edge; join wrapped lines but keep paragraph and § breaks.
  const text = texts
    .join("\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/(\p{Ll})-\n(\p{Ll})/gu, "$1$2") // "Schönheits-⏎reparaturen" → one word
    .replace(/([^\n])\n(?!\n|§|\s*\d+\.\s|\s*\(\d+\))/g, "$1 ")
    .trim();
  // Enough real text on the pages: use it. Otherwise treat the PDF as a scan.
  if (text.replace(/\s/g, "").length > 80 * pages) return { text, images: [], pages: doc.numPages };

  const images: string[] = [];
  for (let i = 1; i <= Math.min(pages, MAX_SCAN_PAGES); i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(2, 1600 / Math.max(base.width, base.height)) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
    images.push(canvas.toDataURL("image/jpeg", 0.85));
  }
  return { text: "", images, pages: doc.numPages };
}
