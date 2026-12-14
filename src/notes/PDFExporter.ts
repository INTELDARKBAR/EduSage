import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import type { StudyNoteDocument } from '../types/edusage';
import { safeFileSlug } from './MarkdownExporter';

/**
 * Renders the styled academic DOM element (preserving KaTeX math and Bengali Unicode glyphs)
 * into a multi-page A4 PDF with headers, footers, and page numbers via jsPDF + html2canvas.
 */
export async function downloadPDFNote(note: StudyNoteDocument, previewElement: HTMLElement): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const canvas = await html2canvas(previewElement, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
    windowWidth: Math.max(previewElement.scrollWidth, 794),
  });

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 12;
  const marginTop = 16;
  const marginBottom = 16;
  const usableWidth = pageWidth - marginX * 2;
  const usableHeight = pageHeight - marginTop - marginBottom;

  const imgWidthPx = canvas.width;
  const imgHeightPx = canvas.height;
  const pxPerMm = imgWidthPx / usableWidth;
  const pageSliceHeightPx = Math.floor(usableHeight * pxPerMm);

  const totalPages = Math.max(1, Math.ceil(imgHeightPx / pageSliceHeightPx));

  for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
    if (pageIndex > 0) pdf.addPage();

    const sliceY = pageIndex * pageSliceHeightPx;
    const currentSliceHeightPx = Math.min(pageSliceHeightPx, imgHeightPx - sliceY);

    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = imgWidthPx;
    sliceCanvas.height = currentSliceHeightPx;
    const ctx = sliceCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(canvas, 0, sliceY, imgWidthPx, currentSliceHeightPx, 0, 0, imgWidthPx, currentSliceHeightPx);
    }

    const sliceData = sliceCanvas.toDataURL('image/jpeg', 0.94);
    const sliceHeightMm = currentSliceHeightPx / pxPerMm;
    pdf.addImage(sliceData, 'JPEG', marginX, marginTop, usableWidth, sliceHeightMm);

    // Subtle academic header & footer
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text('EduSage Academic Notes', marginX, 10);
    pdf.text(note.topic.slice(0, 50), pageWidth - marginX, 10, { align: 'right' });

    pdf.setDrawColor(226, 232, 240);
    pdf.line(marginX, pageHeight - 11, pageWidth - marginX, pageHeight - 11);
    pdf.text(`Page ${pageIndex + 1} of ${totalPages}`, pageWidth / 2, pageHeight - 6.5, { align: 'center' });
  }

  pdf.save(`${safeFileSlug(note.title)}.pdf`);
}
