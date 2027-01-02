// 정답표(CSV)를 읽고 챗봇2 결과와 비교한다.

export const COLUMNS = ['번호', '정책', '원문', '지역', '태그', '나이', '메모'];

// 엑셀은 버전에 따라 UTF-8이 아니라 한글 윈도우 방식(CP949)으로 저장한다.
export function decode(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('euc-kr').decode(buffer);
  }
}

export function toCsv(rows) {
  const cell = (value) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

export function parseCsv(text) {
  const rows = [[]];
  let value = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') value += input[++i];
      else if (char === '"') quoted = false;
      else value += char;
    } else if (char === '"') quoted = true;
    else if (char === ',' || char === '\n') {
      rows.at(-1).push(value.trim());
      value = '';
      if (char === '\n') rows.push([]);
    } else value += char;
  }
  if (value || rows.at(-1).length) rows.at(-1).push(value.trim());
  const [header, ...body] = rows.filter((row) => row.some(Boolean));
  return body.map((row) => Object.fromEntries(header.map((name, i) => [name, row[i] ?? ''])));
}

const list = (text) => [...new Set(text.split(/[,/]/).map((item) => item.trim()).filter(Boolean))].sort();

// "19~39", "~34", "19~", "제한없음", "모름"을 읽는다. 잘못 쓴 값은 null.
export function parseAge(text) {
  const flat = text.replace(/[\s만세]/g, '');
  if (flat === '제한없음') return '제한없음';
  if (flat === '모름') return '모름';
  const match = flat.match(/^(\d{1,2})?[~∼-](\d{1,2})?$/);
  if (!match || (!match[1] && !match[2])) return null;
  return `${Number(match[1] ?? 0) || ''}~${match[2] ?? ''}`;
}

export function policyAge(policy) {
  if (policy.ageStatus === 'none') return '제한없음';
  if (policy.ageStatus === 'unknown') return '모름';
  return `${policy.ageMin || ''}~${policy.ageMax ?? ''}`;
}

// 정답 한 줄을 읽는다. 빈 칸은 아직 안 쓴 것으로 보고 비교에서 뺀다.
export function readAnswer(row, tagNames) {
  const errors = [];
  const tags = row['태그'] ? (row['태그'] === '없음' ? [] : list(row['태그'])) : null;
  for (const tag of tags ?? []) if (!tagNames.includes(tag)) errors.push(`태그 목록에 없는 말: ${tag}`);
  const age = row['나이'] ? parseAge(row['나이']) : null;
  if (row['나이'] && !age) errors.push(`나이를 읽을 수 없음: ${row['나이']}`);
  return { region: row['지역'] ? list(row['지역']) : null, tags, age, errors };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function compare(policy, answer) {
  const results = [];
  const add = (field, source, expected, actual) => {
    if (expected !== null) results.push({ field, source, expected, actual, ok: same(expected, actual) });
  };
  add('지역', '온통청년', answer.region, [...policy.region].sort());
  add('태그', '챗봇2', answer.tags, [...policy.tags].sort());
  add('나이', policy.fieldSource.age === 'source' ? '온통청년' : '챗봇2', answer.age, policyAge(policy));
  return results;
}
