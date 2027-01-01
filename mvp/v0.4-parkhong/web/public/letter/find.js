// 공문에서 읽은 글에서 개인정보로 보이는 곳을 찾는다. AI가 아니라 정해진 모양(번호의 자릿수, "성명" 같은 항목 이름)으로 찾는다.
// 기관의 전화번호, 금액, 기한은 풀이에 필요하므로 남긴다. 글자를 잘못 읽거나 처음 보는 모양이면 놓칠 수 있어, 화면에서 꼭 확인받는다.
//   줄: [{ text, x0, y0, x1, y1, ratio }] (낱말들). 자리는 0~1로 적은 사진 안의 자리. ratio는 사진의 폭 ÷ 높이

export const KINDS = ['name', 'id', 'birth', 'address', 'phone', 'account', 'car', 'mail'];

// 항목 이름 → 종류. 그 오른쪽에 적힌 것을 가린다.
const LABELS = {
  name: ['성명', '이름', '학생', '학생명', '학생이름', '보호자', '보호자명', '세대주', '세대주명', '신청인', '신청자', '대상자', '수급자', '납세자', '납세의무자', '납부자', '소유자', '차주', '예금주', '받는분', '받는사람', '수신인', '위반자', '체납자', '가입자', '계약자', '본인', '자녀', '자녀명', '배우자', '환자명', '임차인', '임대인'],
  id: ['주민등록번호', '주민번호', '외국인등록번호', '등록번호', '여권번호', '운전면허번호', '면허번호'],
  birth: ['생년월일', '출생일', '생일'],
  address: ['주소', '도로명주소', '거주지', '주소지', '등록기준지', '소재지', '사는곳'],
  phone: ['휴대전화', '휴대폰', '핸드폰', '보호자연락처', '연락처', '전화번호'],
  account: ['계좌번호', '가상계좌', '입금계좌', '환급계좌', '납부계좌', '계좌', '전자납부번호', '납부번호', '고지번호', '고객번호', '회원번호', '증번호', '보험증번호'],
  car: ['차량번호', '자동차번호', '자동차등록번호'],
  mail: ['전자우편', '이메일', '메일', 'e-mail', 'email'],
};
const LABEL = new Map(Object.entries(LABELS).flatMap(([kind, names]) => names.map((name) => [name, kind])));
const NOT_NAMES = new Set(['학부모', '보호자', '고객', '귀하', '주민', '선생', '부모', '어머', '아버', '회원', '시민', '구민', '세대주', '신청인', '신청자', '대상자', '수급자', '납세자', '어르', '이용자', '담당자', '가입자', '납부자', '여러', '학생', '본인', '배우자', '자녀', '임차인', '임대인', '민원인', '당사자', '성명', '이름', '주소', '연락처', '서명', '날인', '관계', '번호', '기타', '구분', '해당', '확인', '신청', '제출', '동의', '안내', '명의', '정보', '변경', '등록', '대표', '사용자', '소유자', '환자', '조합원', '입주민', '주민등록번호', '생년월일', '없음', '또는', '대리인']);

// 글만 보고 알 수 있는 모양. ②처럼 동그라미 친 번호가 @로 읽히기도 해서, 이메일은 앞뒤에 영어나 숫자가 이어질 때만 본다. 읽기가 0을 O로, 1을 l로 적을 때가 있어 함께 본다.
const D = '[0-9OoIl]', GAP = '[ .\\-–—~_]{0,3}';
const SHAPES = [
  ['id', new RegExp(`(?<![0-9])${D}{6} ?[-–—~_.] ?[1-8lI*][0-9OoIl*]{0,6}|(?<![0-9])[0-9]{6} ?[1-8][0-9*]{6}(?![0-9])`, 'g')],
  ['phone', new RegExp(`(?<![0-9\\-])[0O][1lI][016789]${GAP}${D}{3,4}${GAP}${D}{4}(?![0-9])`, 'g')],
  ['mail', /[^\s:@가-힣]{3,} ?@ ?[^\s@가-힣]{4,}/g],
  ['car', /(?<![0-9])[0-9]{2,3} ?[가-힣] ?[0-9]{4}(?![0-9])/g],
];
const LONG = /(?<![0-9,.])[0-9][0-9 \-–—]{8,24}[0-9](?![0-9,])/g; // 계좌번호처럼 긴 번호
// 기관 전화: 지역번호, 070, 080, 1588 같은 대표 번호
const OFFICE = /^(0(?!1)\d{1,2}[ \-–—]*\d{3,4}[ \-–—]*\d{4}|1[5-8]\d{2}[ \-–—]*\d{4})\D*$/;
const ASKING = /문의|제출|접수|담당/; // 기관에 묻는 곳을 적은 줄의 이메일은 남긴다.
export const AGENCY = /(시청|구청|군청|도청|센터|복지관|보건소|세무서|공단|교육청|학교|병원|주민센터|법원|경찰서|우체국|제출처|접수처|보내실|오시는|찾아오|장소|교육장|행사장)/;
// 아래 둘은 띄어쓰기를 모두 뺀 글에서 찾는다. 길 이름 주소와, "아파트 203동 704호" 같은 뒷부분
const INSIDE = '(?:[,(]*(?:[가-힣A-Za-z0-9]{0,12}(?:아파트|빌라|맨션|타운|오피스텔|빌딩|연립|주택))?(?:[0-9A-Za-z가-힣]{1,4}[동등])?(?:제?[0-9]{1,4}[호후층])?[),]*){0,3}';
export const ROAD = new RegExp(`(?<![0-9])(?:[0-9]{5})?(?:[가-힣]{2,4}(?:특별시|광역시|특별자치시|특별자치도|도))?[가-힣]{1,8}[시군구](?:[가-힣0-9]{1,6}[읍면동가])?(?:[가-힣0-9]{1,10}(?:로|길|동|리)(?:[0-9]+번?길)?)[0-9]+(?:-[0-9]+)?(?:번지)?(?![0-9]*[년월일원시분건개명])${INSIDE}`);
const HOME = /(?:[가-힣A-Za-z0-9]{1,12}(?:아파트|빌라|맨션|타운|오피스텔|빌딩|연립|주택))?[0-9A-Z]{1,4}[동등]제?[0-9]{2,4}[호후](?![0-9가-힣])/;

const plain = (text) => text.replace(/[\s:：()[\]|·ㆍ.,_*]/g, '');
const named = (text) => /^[가-힣]{2,4}$/.test(text) && !NOT_NAMES.has(text) && !LABEL.has(text);

// 항목 이름인지. 한 글자쯤 잘못 읽어도 알아본다(차량번호 → 차랑번호). sure는 뒤에 쌍점(:)이 있는지
function labelOf(text, sure) {
  const word = plain(text).toLowerCase();
  if (LABEL.has(word)) return LABEL.get(word);
  if (word.length < (sure ? 3 : 4)) return null;
  for (const [name, kind] of LABEL) if (name.length === word.length && [...name].filter((c, i) => c !== word[i]).length === 1) return kind;
  return null;
}

// 글자 읽기는 한국어 낱말을 음절마다 끊어 줄 때가 많다. 사이가 좁으면 한 낱말로 잇고, 글자마다 자리를 적는다.
const NARROW = 0.17; // 글자 높이에 견준, 띄어쓰기가 아닌 사이
function merged(words) {
  const tall = words.map((w) => w.y1 - w.y0).sort((a, b) => a - b)[words.length >> 1] ?? 0, out = [];
  for (const w of words) {
    const chars = [...w.text], wide = (w.x1 - w.x0) / chars.length;
    const cells = chars.map((_, k) => ({ x0: w.x0 + wide * k, x1: w.x0 + wide * (k + 1), y0: w.y0, y1: w.y1 }));
    const last = out.at(-1);
    if (last && (w.x0 - last.cells.at(-1).x1) * (w.ratio ?? 1) < tall * NARROW) { last.text += w.text; last.cells.push(...cells); } else out.push({ text: w.text, cells });
  }
  return out;
}

// 줄의 낱말을 이어 붙인 글과, 글자마다 어느 낱말의 몇째 글자인지
function joined(words) {
  let text = '';
  const from = [];
  words.forEach((w, i) => {
    if (i) { text += ' '; from.push(null); }
    [...w.text].forEach((c, k) => { text += c.length > 1 ? '?' : c; from.push({ i, k }); });
  });
  return { text, from };
}

// 줄의 항목들 [{ kind, at(값이 시작하는 낱말), to(다음 항목 앞) }]. "주민 등록 번호"처럼 띄어 읽은 것도 잇는다.
function labelsIn(words) {
  const found = [];
  for (let i = 0; i < words.length; i += 1) {
    for (let n = Math.min(4, words.length - i); n > 0; n -= 1) {
      const part = words.slice(i, i + n), last = part.at(-1).text, [head, ...rest] = last.split(/[:：]/);
      const kind = labelOf([...part.slice(0, -1).map((w) => w.text), head].join(''), rest.length > 0);
      if (!kind) continue;
      const glued = rest.join('').trim(); // "성명:홍길동"처럼 붙어 있는 값
      found.push({ kind, first: i, at: glued ? i + n - 1 : i + n, skip: glued ? head.length + 1 : 0 });
      i += n - 1;
      break;
    }
  }
  return found.map((x, i) => ({ ...x, to: found[i + 1]?.first ?? words.length }));
}

const PAD = 0.18; // 글자 높이에 견준 여백
function boxOf(words) {
  const y0 = Math.min(...words.map((w) => w.y0)), y1 = Math.max(...words.map((w) => w.y1)), pad = (y1 - y0) * PAD;
  return { x0: Math.min(...words.map((w) => w.x0)) - pad * 1.5, y0: y0 - pad, x1: Math.max(...words.map((w) => w.x1)) + pad * 1.5, y1: y1 + pad };
}

// 줄들 → [{ kind, text, boxes }]. 기울어진 사진에서 위아래 줄까지 덮지 않게 낱말마다 따로 가린다.
export function findPrivate(read) {
  const lines = read.map(merged);
  const found = [], names = new Set();
  const take = (kind, words, from, start, end) => {
    const parts = new Map(); // 낱말 → 가릴 글자의 처음과 끝
    for (let p = start; p < end; p += 1) {
      if (!from[p]) continue;
      const { i, k } = from[p], old = parts.get(i);
      parts.set(i, old ? [old[0], k] : [k, k]);
    }
    const boxes = [...parts].map(([i, [a, b]]) => boxOf(words[i].cells.slice(a, b + 1)));
    if (boxes.length) found.push({ kind, boxes });
  };

  for (const words of lines) {
    const { text, from } = joined(words), all = (kind, pattern, ok = () => true) => { for (const m of text.matchAll(pattern)) if (ok(m[0], m.index)) take(kind, words, from, m.index, m.index + m[0].length); };
    for (const [kind, pattern] of SHAPES) if (kind !== 'mail' || !ASKING.test(text)) all(kind, pattern);
    all('account', LONG, (t) => t.replace(/\D/g, '').length >= 10 && !OFFICE.test(t.trim()));

    for (const { kind, at, to, skip } of labelsIn(words)) {
      if (at >= words.length || at >= to) continue;
      const start = from.findIndex((f) => f && f.i === at) + skip, end = from.findLastIndex((f) => f && f.i === to - 1) + 1, value = text.slice(start, end).replace(/^[\s:：|]+/, '');
      const begin = end - value.length;
      if (!value || /^(과|와|을|를|및|란|등)(?![가-힣]{2} ?$)/.test(value)) continue; // "이름과 주소를 적어"처럼 항목이 아닌 문장
      if (kind === 'name') {
        // 이름은 두 글자에서 네 글자. "홍 길동"처럼 띄어 읽힌 것도 잇는다. 외국인 이름처럼 영어로 적은 것은 네 낱말까지
        const head = /^[가-힣](?: ?[가-힣]){1,3}(?=$|[\s(,|)])/.exec(value), word = head?.[0].replaceAll(' ', '').replace(/(?<=..)(님|씨)$/, '');
        const latin = /^[A-Z][A-Za-z'-]+([ ,]+[A-Z][A-Za-z'-]*){0,4}/.exec(value), first = /^[가-힣]{2,4}(?=[\s(,|)])/.exec(value);
        const hit = first && named(first[0].replace(/(?<=..)(님|씨)$/, '')) ? first : head && named(word) ? head : latin ?? (/[가-힣] ?[가-힣]/.test(value) ? null : [value]); // 영어 이름은 잘 읽지 못한다. 한글이 없으면 모두 가린다.
        if (!hit) continue;
        if (hit === first || hit === head) names.add(hit[0].replaceAll(' ', '').replace(/(?<=..)(님|씨)$/, ''));
        take('name', words, from, begin, begin + hit[0].length);
      } else if (kind === 'address') {
        if (/[0-9]|[가-힣][시군구로길동](\s|$)/.test(value)) take(kind, words, from, begin, end);
      } else if (kind === 'birth') {
        const date = /^[0-9][0-9 .년월일\-/]{4,16}/.exec(value);
        if (date) take(kind, words, from, begin, begin + date[0].trimEnd().length);
      } else if (kind === 'mail') {
        if (/[A-Za-z0-9@]/.test(value) && !ASKING.test(text)) take(kind, words, from, begin, end);
      } else {
        // 숫자가 든 낱말부터 끝까지. 번호 모양으로 읽히지 않았어도 가린다. 기관 전화는 남긴다.
        const digits = /[0-9][^가-힣]*/.exec(value), got = digits?.[0].trim() ?? '';
        if (got.replace(/\D/g, '').length >= 4 && !OFFICE.test(got)) take(kind, words, from, kind === 'car' ? begin : begin + digits.index, kind === 'car' ? end : begin + digits.index + got.length);
      }
    }

    // 띄어쓰기를 뺀 글에서 찾고, 원래 자리로 되돌린다.
    const tight = [...text].map((c, i) => [c, i]).filter(([c]) => c !== ' '), close = tight.map(([c]) => c).join('');
    const hide = (kind, at, length) => take(kind, words, from, tight[at][1], tight[at + length - 1][1] + 1);
    // "홍길동 귀하", "홍길동님의"
    for (const m of close.matchAll(/(?<![가-힣])([가-힣]{2,4}?)(귀하|님|씨)(?=$|[^가-힣]|[의은이께을를])/g)) {
      if (!named(m[1])) continue;
      names.add(m[1]);
      hide('name', m.index, m[1].length);
    }
    // 이름표 없이 적힌 주소(봉투의 받는 곳). 기관의 주소는 남긴다.
    if (!AGENCY.test(close) && !labelsIn(words).some((l) => l.kind === 'address')) {
      const hit = ROAD.exec(close) ?? HOME.exec(close);
      if (hit) hide('address', hit.index, hit[0].length);
    }
  }
  // 한 번 찾은 이름은 다른 곳에 있어도 가린다.
  for (const words of lines) {
    const { text, from } = joined(words), tight = [...text].map((c, i) => [c, i]).filter(([c]) => c !== ' '), close = tight.map(([c]) => c).join('');
    for (const name of names) for (let at = close.indexOf(name); at >= 0; at = close.indexOf(name, at + 1)) if (name.length > 2 || !/[가-힣]/.test(close[at - 1] ?? '')) take('name', words, from, tight[at][1], tight[at + name.length - 1][1] + 1);
  }
  return tidy(found);
}

// 같은 곳을 두 번 세지 않는다.
function tidy(found) {
  const out = [];
  const inside = (a, b) => a.x0 >= b.x0 - 1e-6 && a.x1 <= b.x1 + 1e-6 && a.y0 >= b.y0 - 1e-6 && a.y1 <= b.y1 + 1e-6;
  const size = (f) => f.boxes.reduce((n, b) => n + b.x1 - b.x0, 0);
  for (const f of [...found].sort((a, b) => size(b) - size(a))) {
    if (!out.some((o) => f.boxes.every((a) => o.boxes.some((b) => inside(a, b))))) out.push(f);
  }
  return out;
}
