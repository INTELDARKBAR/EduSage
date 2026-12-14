import type { StudyNoteDocument } from '../types/edusage';

export function buildMarkdownFromNote(note: StudyNoteDocument): string {
  const lines: string[] = [];
  lines.push(`# ${note.title}`);
  lines.push('');
  lines.push(`*${note.coverSubtitle}*`);
  lines.push('');
  lines.push(`**Topic:** ${note.topic} | **Style:** ${note.style.replace(/_/g, ' ')} | **Updated:** ${new Date(note.updatedAt).toLocaleDateString()}`);
  lines.push('');

  if (note.learningObjectives.length > 0) {
    lines.push('## Learning Objectives');
    lines.push('');
    for (const obj of note.learningObjectives) {
      lines.push(`- ${obj}`);
    }
    lines.push('');
  }

  lines.push('## Table of Contents');
  lines.push('');
  note.sections.forEach((sec, idx) => {
    lines.push(`${idx + 1}. ${sec.heading}`);
  });
  lines.push('');

  for (const sec of note.sections) {
    lines.push(`## ${sec.heading}`);
    lines.push('');
    if (sec.body) {
      lines.push(sec.body);
      lines.push('');
    }
    if (sec.highlight) {
      lines.push(`> **Key Takeaway:** ${sec.highlight}`);
      lines.push('');
    }
    if (sec.bullets && sec.bullets.length > 0) {
      for (const b of sec.bullets) {
        lines.push(`- ${b}`);
      }
      lines.push('');
    }
    if (sec.equations && sec.equations.length > 0) {
      for (const eq of sec.equations) {
        lines.push('$$');
        lines.push(eq);
        lines.push('$$');
        lines.push('');
      }
    }
    if (sec.table && sec.table.headers.length > 0) {
      lines.push(`| ${sec.table.headers.join(' | ')} |`);
      lines.push(`| ${sec.table.headers.map(() => '---').join(' | ')} |`);
      for (const row of sec.table.rows) {
        lines.push(`| ${row.join(' | ')} |`);
      }
      lines.push('');
    }
  }

  if (note.referencesNote) {
    lines.push('## Suggested Further Study');
    lines.push('');
    lines.push(note.referencesNote);
    lines.push('');
  }

  return lines.join('\n');
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function safeFileSlug(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return cleaned || 'edusage-notes';
}

export function downloadMarkdownNote(note: StudyNoteDocument) {
  const md = buildMarkdownFromNote(note);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  triggerBlobDownload(blob, `${safeFileSlug(note.title)}.md`);
}
