/**
 * Pure, framework-free sanitizer and document builder for AI-generated HTML/SVG diagrams.
 * Applied as defense-in-depth BEFORE rendering inside a strict sandbox="" iframe
 * with a restrictive Content-Security-Policy (no scripts, no network fetches, no same-origin access).
 */

export function extractHtmlSnippet(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;

  // Prefer fenced ```html or ```svg code blocks
  const fenced = raw.match(/```(?:html|svg|htm)\s*([\s\S]*?)```/i);
  if (fenced?.[1]?.trim()) {
    return fenced[1].trim();
  }

  // Fallback: raw inline <svg>...</svg>
  const svgMatch = raw.match(/<svg[\s\S]*?<\/svg>/i);
  if (svgMatch?.[0]?.trim()) {
    return svgMatch[0].trim();
  }

  return null;
}

export function sanitizeDiagramHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';

  let cleaned = rawHtml
    // Remove HTML comments
    .replace(/<!--[\s\S]*?-->/g, '')
    // Strip active / dangerous container tags completely (content included)
    .replace(/<(script|iframe|frame|frameset|object|embed|applet|noscript|template|textarea|form)\b[\s\S]*?<\/\1>/gi, '')
    // Strip standalone / self-closing dangerous tags
    .replace(/<\/?(script|iframe|frame|frameset|object|embed|applet|noscript|template|textarea|form|input|button|select|option|link|meta|base|portal|audio|video|source|track)\b[^>]*>/gi, '')
    // Strip CSS external imports and url(...) referencing remote/javascript schemes
    .replace(/@import\b[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/url\s*\(\s*(['"]?)\s*(?:https?:|ftp:|javascript:|vbscript:|file:|\/\/)[^)]*\1\s*\)/gi, 'none')
    // Strip inline event handler attributes (onclick, onload, onerror, etc.)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Strip javascript:/vbscript:/file: schemes in href/src/xlink:href attributes
    .replace(/\s+(href|xlink:href|src|action|formaction)\s*=\s*(?:"\s*(?:javascript:|vbscript:|file:)[^"]*"|'\s*(?:javascript:|vbscript:|file:)[^']*'|(?:javascript:|vbscript:|file:)[^\s>]+)/gi, '')
    // Strip external http/https image src inside diagrams so sandbox stays completely offline/safe
    .replace(/\s+(src|href|xlink:href)\s*=\s*(?:"\s*(?:https?:)?\/\/[^"]*"|'\s*(?:https?:)?\/\/[^']*')/gi, '')
    // Neutralize foreignObject inside SVG (can smuggle active HTML contexts in older renderers)
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .trim();

  // Bound extreme payloads to keep rendering snappy
  if (cleaned.length > 48000) {
    cleaned = cleaned.slice(0, 48000);
  }

  return cleaned;
}

function escapeTitle(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Builds a complete, offline, zero-script HTML document safe for <iframe sandbox="" srcDoc={...} />.
 */
export function buildSandboxedDiagramSrcDoc(rawHtml: string, title = 'EduSage Diagram'): string {
  const safeContent = sanitizeDiagramHtml(rawHtml);
  const safeTitle = escapeTitle(title);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:;" />
  <title>${safeTitle}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 12px;
      width: 100%;
      min-height: 100%;
      background: #132328;
      color: #f3f6f4;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Bengali", "Hind Siliguri", Roboto, sans-serif;
      line-height: 1.45;
      overflow-x: auto;
    }
    body {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    svg {
      max-width: 100%;
      height: auto;
      display: block;
      margin: 0 auto;
    }
    table {
      border-collapse: collapse;
      max-width: 100%;
    }
    text {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Bengali", "Hind Siliguri", sans-serif;
    }
  </style>
</head>
<body>
${safeContent || '<p style="color:#9cb6be;font-size:13px;">No diagram markup provided.</p>'}
</body>
</html>`;
}
