import crypto from 'crypto';

const CHALLENGE_TTL_MS = 1000 * 60 * 5; // 5 minutes
const PASS_TTL_MS = 1000 * 60 * 60 * 2; // 2 hours
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

// Avoid ambiguous glyphs (0/O, 1/I/l) so real students can read easily.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Track spent challenge IDs to prevent replay attacks (auto-pruned).
const spentChallengeIds = new Map<string, number>();

function getSecret(): string {
  const envSecret = process.env.CAPTCHA_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_SECRET;
}

function pruneSpent(nowMs = Date.now()) {
  for (const [id, exp] of spentChallengeIds.entries()) {
    if (exp <= nowMs) {
      spentChallengeIds.delete(id);
    }
  }
}

function b64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function b64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function hmacSign(data: string): string {
  return b64UrlEncode(crypto.createHmac('sha256', getSecret()).update(data).digest());
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function hashAnswer(challengeId: string, answer: string): string {
  const normalized = answer.trim().toUpperCase();
  return hmacSign(`ans:${challengeId}:${normalized}`);
}

export type CaptchaMode = 'code' | 'math';

function randomCode(length = 5): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return out;
}

function randomMath(): { prompt: string; answer: string } {
  const a = crypto.randomInt(4, 24);
  const b = crypto.randomInt(2, 16);
  const useSub = crypto.randomInt(0, 2) === 1;
  if (useSub && a >= b) {
    return { prompt: `${a} − ${b} = ?`, answer: String(a - b) };
  }
  return { prompt: `${a} + ${b} = ?`, answer: String(a + b) };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderDistortedSvg(displayText: string, mode: CaptchaMode): string {
  const width = 220;
  const height = 68;
  const bgPalette = ['#eef2f6', '#f1f5f9', '#edf4f3'];
  const bg = bgPalette[crypto.randomInt(0, bgPalette.length)];
  const inks = ['#0f172a', '#0f766e', '#1e3a5f', '#334155', '#155e75'];

  // Subtle interfering curves
  const curves: string[] = [];
  for (let i = 0; i < 4; i++) {
    const x1 = crypto.randomInt(0, 35);
    const y1 = crypto.randomInt(10, height - 10);
    const cx = crypto.randomInt(Math.floor(width / 3), Math.floor((width * 2) / 3));
    const cy = crypto.randomInt(5, height - 5);
    const x2 = crypto.randomInt(width - 35, width);
    const y2 = crypto.randomInt(10, height - 10);
    const stroke = i % 2 === 0 ? '#94a3b8' : '#5eead4';
    curves.push(
      `<path d="M${x1},${y1} Q${cx},${cy} ${x2},${y2}" fill="none" stroke="${stroke}" stroke-opacity="0.45" stroke-width="${1 + (i % 2) * 0.6}" />`,
    );
  }

  // Subtle background dots
  const dots: string[] = [];
  for (let i = 0; i < 24; i++) {
    const dx = crypto.randomInt(6, width - 6);
    const dy = crypto.randomInt(6, height - 6);
    const r = 0.9 + crypto.randomInt(0, 12) / 10;
    dots.push(`<circle cx="${dx}" cy="${dy}" r="${r.toFixed(1)}" fill="#64748b" fill-opacity="0.22" />`);
  }

  let glyphs = '';
  if (mode === 'code') {
    const chars = displayText.split('');
    const step = (width - 42) / chars.length;
    glyphs = chars
      .map((ch, idx) => {
        const x = 28 + idx * step + crypto.randomInt(-3, 4);
        const y = 43 + crypto.randomInt(-5, 6);
        const rot = crypto.randomInt(-18, 19);
        const fill = inks[crypto.randomInt(0, inks.length)];
        const size = crypto.randomInt(26, 31);
        return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" fill="${fill}" font-family="IBM Plex Mono, monospace" font-size="${size}" font-weight="700" text-anchor="middle">${escapeXml(ch)}</text>`;
      })
      .join('');
  } else {
    const rot = crypto.randomInt(-5, 6);
    const fill = inks[crypto.randomInt(0, inks.length)];
    glyphs = `<text x="${width / 2}" y="44" transform="rotate(${rot} ${width / 2} 44)" fill="${fill}" font-family="Fraunces, Georgia, serif" font-size="28" font-weight="700" text-anchor="middle">${escapeXml(displayText)}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Security verification challenge">
  <rect width="${width}" height="${height}" rx="8" fill="${bg}" />
  ${dots.join('')}
  ${curves.join('')}
  ${glyphs}
</svg>`;
}

interface ChallengePayload {
  id: string;
  h: string;
  exp: number;
  mode: CaptchaMode;
}

interface PassPayload {
  pid: string;
  exp: number;
}

export interface GeneratedChallenge {
  challengeToken: string;
  svg: string;
  mode: CaptchaMode;
  expiresInSeconds: number;
  // Returned internally only for deterministic tests
  _answerForTest?: string;
}

export function createCaptchaChallenge(
  mode: CaptchaMode = 'code',
  nowMs = Date.now(),
  includeAnswerForTest = false,
): GeneratedChallenge {
  pruneSpent(nowMs);
  const safeMode: CaptchaMode = mode === 'math' ? 'math' : 'code';
  const id = crypto.randomUUID();
  const generated = safeMode === 'math' ? randomMath() : (() => {
    const code = randomCode(5);
    return { prompt: code, answer: code };
  })();

  const payload: ChallengePayload = {
    id,
    h: hashAnswer(id, generated.answer),
    exp: nowMs + CHALLENGE_TTL_MS,
    mode: safeMode,
  };
  const body = b64UrlEncode(JSON.stringify(payload));
  const challengeToken = `${body}.${hmacSign(`ch:${body}`)}`;

  return {
    challengeToken,
    svg: renderDistortedSvg(generated.prompt, safeMode),
    mode: safeMode,
    expiresInSeconds: Math.floor(CHALLENGE_TTL_MS / 1000),
    ...(includeAnswerForTest ? { _answerForTest: generated.answer } : {}),
  };
}

export function verifyCaptchaAnswer(params: {
  challengeToken: string;
  answer: string;
  honeypot?: string;
  nowMs?: number;
}): { ok: true; passToken: string; expiresAt: number } | { ok: false; error: string } {
  const nowMs = params.nowMs ?? Date.now();
  pruneSpent(nowMs);

  // Silent bot trap: if hidden honeypot field is filled, reject.
  if (typeof params.honeypot === 'string' && params.honeypot.trim().length > 0) {
    return { ok: false, error: 'Verification failed. Please try a new challenge.' };
  }

  if (typeof params.challengeToken !== 'string' || typeof params.answer !== 'string') {
    return { ok: false, error: 'Missing verification code.' };
  }

  const cleanAnswer = params.answer.trim();
  if (!cleanAnswer || cleanAnswer.length > 24) {
    return { ok: false, error: 'Enter the verification code shown in the image.' };
  }

  const parts = params.challengeToken.split('.');
  if (parts.length !== 2) {
    return { ok: false, error: 'Invalid challenge token.' };
  }
  const [body, sig] = parts;
  if (!body || !sig || !timingSafeEqualStr(sig, hmacSign(`ch:${body}`))) {
    return { ok: false, error: 'Challenge signature invalid. Refresh and try again.' };
  }

  let payload: ChallengePayload;
  try {
    payload = JSON.parse(b64UrlDecode(body)) as ChallengePayload;
  } catch {
    return { ok: false, error: 'Malformed challenge token.' };
  }

  if (!payload || typeof payload.id !== 'string' || typeof payload.h !== 'string' || typeof payload.exp !== 'number') {
    return { ok: false, error: 'Invalid challenge data.' };
  }

  if (payload.exp <= nowMs) {
    return { ok: false, error: 'Challenge expired. Please refresh and try again.' };
  }

  if (spentChallengeIds.has(payload.id)) {
    return { ok: false, error: 'This challenge was already used. Refresh for a new one.' };
  }

  const submittedHash = hashAnswer(payload.id, cleanAnswer);
  if (!timingSafeEqualStr(submittedHash, payload.h)) {
    return { ok: false, error: 'Incorrect code. Please check the image or refresh.' };
  }

  // Mark challenge spent (single-use anti-replay)
  spentChallengeIds.set(payload.id, payload.exp);

  const passPayload: PassPayload = {
    pid: crypto.randomUUID(),
    exp: nowMs + PASS_TTL_MS,
  };
  const passBody = b64UrlEncode(JSON.stringify(passPayload));
  const passToken = `${passBody}.${hmacSign(`pass:${passBody}`)}`;

  return { ok: true, passToken, expiresAt: passPayload.exp };
}

export function verifyCaptchaPassToken(token: string | undefined, nowMs = Date.now()): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [body, sig] = parts;
  if (!body || !sig || !timingSafeEqualStr(sig, hmacSign(`pass:${body}`))) {
    return false;
  }

  try {
    const parsed = JSON.parse(b64UrlDecode(body)) as Partial<PassPayload>;
    return typeof parsed.pid === 'string' && typeof parsed.exp === 'number' && parsed.exp > nowMs;
  } catch {
    return false;
  }
}
