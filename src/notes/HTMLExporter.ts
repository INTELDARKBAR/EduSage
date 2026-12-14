import type { StudyNoteDocument } from '../types/edusage';
import { safeFileSlug, triggerBlobDownload } from './MarkdownExporter';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildStandaloneHTMLFromNote(note: StudyNoteDocument): string {
  const tocItems = note.sections
    .map((s, i) => `<li><a href="#sec-${i}">${escapeHtml(s.heading)}</a></li>`)
    .join('\n');

  const objectivesHtml =
    note.learningObjectives.length > 0
      ? `<section class="objectives"><h2>Learning Objectives</h2><ul>${note.learningObjectives
          .map((o) => `<li>${escapeHtml(o)}</li>`)
          .join('')}</ul></section>`
      : '';

  const sectionsHtml = note.sections
    .map((sec, idx) => {
      const bullets = sec.bullets?.length
        ? `<ul>${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
        : '';
      const equations = sec.equations?.length
        ? sec.equations.map((eq) => `<pre class="equation">${escapeHtml(eq)}</pre>`).join('')
        : '';
      const highlight = sec.highlight
        ? `<div class="highlight"><strong>Key Takeaway:</strong> ${escapeHtml(sec.highlight)}</div>`
        : '';
      const table = sec.table?.headers.length
        ? `<table><thead><tr>${sec.table.headers
            .map((h) => `<th>${escapeHtml(h)}</th>`)
            .join('')}</tr></thead><tbody>${sec.table.rows
            .map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table>`
        : '';

      return `<section id="sec-${idx}" class="chapter">
        <h2>${escapeHtml(sec.heading)}</h2>
        ${sec.body ? `<p>${escapeHtml(sec.body).replace(/\n/g, '<br/>')}</p>` : ''}
        ${highlight}
        ${equations}
        ${bullets}
        ${table}
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="${note.language.startsWith('bn') ? 'bn' : 'en'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(note.title)} — EduSage Study Notes</title>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700&family=Hind+Siliguri:wght@400;600&family=Plus+Jakarta+Sans:wght@400;600&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />
<style>
  body { font-family: "Plus Jakarta Sans", "Hind Siliguri", "Noto Sans Bengali", sans-serif; color: #111827; background: #f8fafc; margin: 0; padding: 32px 16px; line-height: 1.7; }
  .page { max-width: 820px; margin: 0 auto; background: #fff; padding: 56px 64px; border: 1px solid #e2e8f0; }
  .cover { border-bottom: 2px solid #0f766e; padding-bottom: 32px; margin-bottom: 36px; }
  .kicker { font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #0f766e; font-weight: 600; }
  h1 { font-family: "Fraunces", "Hind Siliguri", Georgia, serif; font-size: 34px; line-height: 1.2; margin: 12px 0 8px; }
  .subtitle { color: #526071; font-size: 16px; margin: 0 0 12px; }
  .meta { font-size: 13px; color: #64748b; }
  h2 { font-family: "Fraunces", "Hind Siliguri", Georgia, serif; font-size: 22px; margin: 28px 0 10px; color: #0f172a; }
  .toc ol { padding-left: 20px; }
  .toc a { color: #0f766e; text-decoration: none; }
  .equation { font-family: "IBM Plex Mono", monospace; background: #f1f5f9; border: 1px solid #e2e8f0; padding: 12px 16px; overflow-x: auto; font-size: 14px; }
  .highlight { background: #ecfdf5; border: 1px solid #a7f3d0; padding: 12px 16px; margin: 14px 0; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
  th, td { border: 1px solid #cbd5e1; padding: 9px 12px; text-align: left; }
  th { background: #f1f5f9; font-weight: 600; }
  footer { margin-top: 48px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; }
  @media print { body { background: #fff; padding: 0; } .page { border: none; padding: 24px 0; } }
</style>
</head>
<body>
  <article class="page">
    <header class="cover">
      <div class="kicker">EduSage Academic Notes</div>
      <h1>${escapeHtml(note.title)}</h1>
      <p class="subtitle">${escapeHtml(note.coverSubtitle)}</p>
      <div class="meta">Topic: ${escapeHtml(note.topic)} · Style: ${escapeHtml(note.style.replace(/_/g, ' '))} · Generated ${new Date(note.updatedAt).toLocaleDateString()}</div>
    </header>
    ${objectivesHtml}
    <nav class="toc"><h2>Table of Contents</h2><ul style="list-style:none;padding-left:0;line-height:1.9">${tocItems}</ul></nav>
    ${sectionsHtml}
    ${note.referencesNote ? `<section><h2>Suggested Further Study</h2><p>${escapeHtml(note.referencesNote)}</p></section>` : ''}
    <footer>EduSage Virtual Classroom · Offline-readable academic document</footer>
  </article>
</body>
</html>`;
}

export function downloadHTMLNote(note: StudyNoteDocument) {
  const html = buildStandaloneHTMLFromNote(note);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, `${safeFileSlug(note.title)}.html`);
}
