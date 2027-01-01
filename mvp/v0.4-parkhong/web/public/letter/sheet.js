// 풀이 결과에서 화면이 쓸 것을 만드는 규칙. 화면(DOM)을 쓰지 않아 검사하기 쉽다.
import { daysBetween, isoDate, addDays, parseDay } from '../rules/util.js';

// 번역할 줄들. 겹치는 줄은 한 번만 보낸다.
export const linesOf = (x) => [...new Set([
  x.title, ...x.summary, ...x.todo.map((t) => t.text), ...x.dates.flatMap((d) => [d.what, d.quote]), ...x.bring.flatMap((b) => [b.name, b.easy]),
  ...x.who.map((w) => w.text), ...x.money.flatMap((m) => [m.what, m.quote]), ...x.miss.map((m) => m.text), ...x.words.map((w) => w.easy), ...x.unread,
].filter(Boolean))];

// 가장 먼저 챙길 마감일. 지난 것보다 남은 것이 먼저다.
export function nextDeadline(x, today) {
  const all = x.dates.filter((d) => d.deadline && d.date).sort((a, b) => a.date.localeCompare(b.date));
  return all.find((d) => daysBetween(today, parseDay(d.date)) >= 0) ?? all.at(-1) ?? null;
}

export function leftText(iso, today) {
  const left = daysBetween(today, parseDay(iso));
  return left < 0 ? '지났어요' : left === 0 ? '오늘' : `D-${left}`;
}

const LOCALE = { th: 'th-TH-u-ca-gregory', tl: 'fil', ne: 'ne-u-nu-latn', km: 'km-u-nu-latn' };
export const longDate = (iso, lang) => new Intl.DateTimeFormat(LOCALE[lang] ?? lang, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(parseDay(iso));

// 고를 수 있는 알림(며칠 전). 아침 9시에 알리므로, 그때가 이미 지났으면 뺀다.
export const ALARMS = [3, 1, 0];
export const alarmsFor = (iso, now) => ALARMS.filter((days) => addDays(parseDay(iso), -days).getTime() + 9 * 3_600_000 > now.getTime());

// 휴대폰 달력에 넣는 파일. 마감일 하루짜리 일정이고, before에 든 날(며칠 전)마다 아침 9시에 알린다.
export function calendarFile(title, { what, date, quote }, { now = new Date(), before = [3, 1] } = {}) {
  const safe = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' ');
  const day = (d) => isoDate(d).replaceAll('-', ''), start = parseDay(date);
  // 한 줄은 75바이트까지라서 나눠 적는다.
  const fold = (line) => {
    const out = [''];
    for (const c of line) {
      if (new TextEncoder().encode(out.at(-1) + c).length > 73) out.push(' ');
      out[out.length - 1] += c;
    }
    return out.join('\r\n');
  };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//gwangcle//letter//KO', 'BEGIN:VEVENT', `UID:${date}-${now.getTime()}@gwangcle`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${day(start)}`, `DTEND;VALUE=DATE:${day(addDays(start, 1))}`,
    `SUMMARY:${safe(`[${what || '마감'}] ${title}`)}`, `DESCRIPTION:${safe(`공문에 적힌 글: ${quote}. AI가 읽은 날짜이니 종이에서 다시 확인하세요.`)}`,
    // 하루짜리 일정은 0시에 시작한다. 하루 전 9시는 15시간 앞, 그날 9시는 9시간 뒤.
    ...before.flatMap((days) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(title)}`, `TRIGGER:${days ? `-PT${days * 24 - 9}H` : 'PT9H'}`, 'END:VALARM']), 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
}

// 가족이나 복지사에게 보낼 글. 원문 전체는 넣지 않고 챙길 것만 적는다. 번역이 없는 줄은 한국어로 적는다.
export function shareText(x, { lang, made, today, word }) {
  const t = (ko) => made[ko] ?? ko, main = nextDeadline(x, today);
  const part = (key, rows) => (rows.length ? ['', `■ ${word(key)}`, ...rows.map((row) => `- ${row}`)] : []);
  return [`[${t(x.title || '공문')}]`, x.from, word(x.must),
    ...part('until', main ? [`${longDate(main.date, lang)} (${main.quote})`] : []),
    ...part('dates', x.dates.filter((d) => d !== main).map((d) => [d.what && t(d.what), d.quote].filter(Boolean).join(': '))),
    ...part('todo', x.todo.map((d) => t(d.text))), ...part('bring', x.bring.map((b) => t(b.name))),
    ...part('call', x.phones.map((p) => `${p.who} ${p.number}`.trim())), '', word('check')].filter((line) => typeof line === 'string').join('\n');
}

// 이름이 공문에 나오는 앱 속 지원. 같은 지원인지는 알 수 없으므로 화면에서 "이름이 비슷한"이라고 적는다.
const bare = (text) => text.normalize('NFKC').replace(/\([^)]*\)/g, '').replace(/[\s\p{P}\p{S}]/gu, '');
export function related(x, supports) {
  const all = bare(x.text), title = bare(x.title);
  return supports.filter(({ name }) => {
    const words = name.replace(/\([^)]*\)/g, '').split(/\s+/).map(bare).filter((w) => w.length > 1);
    return (bare(name).length >= 5 && all.includes(bare(name))) || (words.length > 1 && words.every((w) => title.includes(w)));
  }).slice(0, 3);
}

// 사진이 흐린지. AI는 흐린 글을 그럴듯하게 지어내기도 해서, 보내기 전에 기기 안에서 잰다.
// 이웃한 점의 밝기 차이가 큰 곳(글자의 가장자리)이 얼마나 또렷한지를 사진의 밝기 폭에 견준다.
// 가상 공문으로 재어 보니 읽을 수 있는 사진은 0.2보다 크고, AI가 낱말을 틀리기 시작한 사진은 0.13이었다.
export const BLURRY = 0.17;
export function sharpness({ data, width, height }) {
  const light = (i) => 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  const edges = new Uint32Array(256), tones = new Uint32Array(256);
  let count = 0;
  for (let y = 1; y < height - 1; y += 2) for (let x = 1; x < width - 1; x += 2) {
    const i = y * width + x;
    edges[Math.min(255, Math.round(Math.max(Math.abs(light(i + 1) - light(i - 1)), Math.abs(light(i + width) - light(i - width)))))] += 1;
    tones[Math.min(255, Math.round(light(i)))] += 1;
    count += 1;
  }
  const at = (bins, share) => { let sum = 0; return bins.findIndex((n) => (sum += n) >= count * share); };
  return at(edges, 0.99) / (at(tones, 0.99) - at(tones, 0.01) + 1);
}
