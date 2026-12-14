import {
  AlignmentType,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { StudyNoteDocument } from '../types/edusage';
import { safeFileSlug, triggerBlobDownload } from './MarkdownExporter';

const FONT_FAMILY = 'Noto Sans Bengali';

export async function downloadDOCXNote(note: StudyNoteDocument): Promise<void> {
  const children: Array<Paragraph | Table> = [
    new Paragraph({
      spacing: { before: 1400, after: 200 },
      alignment: AlignmentType.LEFT,
      children: [
        new TextRun({
          text: 'EDUSAGE ACADEMIC STUDY NOTES',
          size: 20,
          bold: true,
          color: '0F766E',
          font: FONT_FAMILY,
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: note.title,
          bold: true,
          size: 44,
          font: FONT_FAMILY,
          color: '111827',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: note.coverSubtitle,
          italics: true,
          size: 24,
          color: '526071',
          font: FONT_FAMILY,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 400 },
      children: [
        new TextRun({
          text: `Topic: ${note.topic}  ·  Format: ${note.style.replace(/_/g, ' ')}  ·  Date: ${new Date(note.updatedAt).toLocaleDateString()}`,
          size: 20,
          color: '64748B',
          font: FONT_FAMILY,
        }),
      ],
    }),
  ];

  if (note.learningObjectives.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 320, after: 140 },
        children: [new TextRun({ text: 'Learning Objectives', bold: true, font: FONT_FAMILY, size: 28 })],
      }),
    );
    for (const obj of note.learningObjectives) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 80 },
          children: [new TextRun({ text: obj, size: 22, font: FONT_FAMILY })],
        }),
      );
    }
  }

  // Table of contents summary on cover page
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 360, after: 140 },
      children: [new TextRun({ text: 'Contents', bold: true, font: FONT_FAMILY, size: 28 })],
    }),
  );
  note.sections.forEach((sec, idx) => {
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [new TextRun({ text: `${idx + 1}. ${sec.heading}`, size: 22, color: '334155', font: FONT_FAMILY })],
      }),
    );
  });

  // Page break before main chapters
  children.push(new Paragraph({ children: [new PageBreak()] }));

  for (const sec of note.sections) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 280, after: 120 },
        children: [new TextRun({ text: sec.heading, bold: true, size: 30, color: '0F172A', font: FONT_FAMILY })],
      }),
    );

    if (sec.body) {
      for (const para of sec.body.split(/\n+/)) {
        if (!para.trim()) continue;
        children.push(
          new Paragraph({
            spacing: { after: 120, line: 340 },
            children: [new TextRun({ text: para.trim(), size: 22, font: FONT_FAMILY, color: '1F2937' })],
          }),
        );
      }
    }

    if (sec.highlight) {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 140 },
          children: [
            new TextRun({ text: 'Key Takeaway: ', bold: true, color: '0F766E', size: 22, font: FONT_FAMILY }),
            new TextRun({ text: sec.highlight, italics: true, color: '0F172A', size: 22, font: FONT_FAMILY }),
          ],
        }),
      );
    }

    if (sec.equations && sec.equations.length > 0) {
      for (const eq of sec.equations) {
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 100 },
            indent: { left: 480 },
            children: [new TextRun({ text: eq, font: 'Courier New', size: 22, color: '0F172A' })],
          }),
        );
      }
    }

    if (sec.bullets && sec.bullets.length > 0) {
      for (const b of sec.bullets) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 70 },
            children: [new TextRun({ text: b, size: 22, font: FONT_FAMILY })],
          }),
        );
      }
    }

    if (sec.table && sec.table.headers.length > 0) {
      const headerRow = new TableRow({
        children: sec.table.headers.map(
          (h) =>
            new TableCell({
              children: [
                new Paragraph({
                  children: [new TextRun({ text: h, bold: true, size: 20, font: FONT_FAMILY })],
                }),
              ],
            }),
        ),
      });
      const dataRows = sec.table.rows.map(
        (r) =>
          new TableRow({
            children: r.map(
              (cell) =>
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: cell, size: 20, font: FONT_FAMILY })],
                    }),
                  ],
                }),
            ),
          }),
      );
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [headerRow, ...dataRows],
        }),
      );
      children.push(new Paragraph({ spacing: { after: 160 }, children: [] }));
    }
  }

  if (note.referencesNote) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 320, after: 100 },
        children: [new TextRun({ text: 'Suggested Further Study', bold: true, size: 26, font: FONT_FAMILY })],
      }),
    );
    children.push(
      new Paragraph({
        children: [new TextRun({ text: note.referencesNote, size: 21, color: '475569', font: FONT_FAMILY })],
      }),
    );
  }

  const doc = new Document({
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: `${note.title} — EduSage`, size: 16, color: '64748B', font: FONT_FAMILY })],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'Page ', size: 18, color: '64748B', font: FONT_FAMILY }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '64748B' }),
                  new TextRun({ text: ' of ', size: 18, color: '64748B', font: FONT_FAMILY }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '64748B' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${safeFileSlug(note.title)}.docx`);
}
