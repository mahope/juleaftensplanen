// T1-2: .ics-fil genereret lokalt. Tekst escapes efter RFC 5545.
import type { Task } from './plan';

export function escapeIcsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Lokal (flydende) tid: minutter fra midnat 24. december i året. */
function localStamp(year: number, min: number): string {
  const d = new Date(year, 11, 24, 0, min);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

function utcStamp(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

const utf8 = new TextEncoder();

/** Folder linjer, så ingen linje er over 75 oktetter (RFC 5545 3.1). Deler aldrig et tegn. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = utf8.encode(ch).length;
    if (bytes + n > 75) {
      out.push(cur);
      cur = ' ';
      bytes = 1;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

export function buildIcs(
  tasks: Task[],
  opts: { year: number; now: Date; summary: (t: Task) => string; description?: (t: Task) => string },
): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ship by Morning//Juleaftensplanen//DA', 'CALSCALE:GREGORIAN'];
  const stamp = utcStamp(opts.now);
  for (const t of tasks) {
    // Hvile er kun en pause, men ventetid kræver handling og skal med.
    if (t.kind === 'rest') continue;
    const description = opts.description?.(t) ?? '';
    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcsText(t.id)}-${opts.year}@juleaftensplanen`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${localStamp(opts.year, t.startMin)}`,
      `DTEND:${localStamp(opts.year, t.endMin)}`,
      `SUMMARY:${escapeIcsText(opts.summary(t))}`,
      ...(description ? [`DESCRIPTION:${escapeIcsText(description)}`] : []),
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
