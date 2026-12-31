"""광클 새 지원 후보를 공공데이터 API에서 받아 중복 표시까지 채웁니다. 파이썬만 있으면 됩니다.

  python3 auto.py   (data/collector 폴더에서)

output/candidates.csv에 씁니다. list.csv는 읽기만 합니다. 승인 칸은 비워 두고, 이미 있는 줄의 승인 칸과 적어 둔 값은 바꾸지 않습니다.
키는 작업 환경의 비밀 칸(api.odcloud.kr, Authorization: Infuser)에 넣거나 DATA_GO_KR_KEY로 넘깁니다.
"""
import argparse, csv, datetime, difflib, json, os, re, sys, urllib.error, urllib.parse, urllib.request

API = 'https://api.odcloud.kr/api/gov24/v3/'
GU = ['북구', '광산구', '서구', '동구', '남구']
TODAY = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date()


def fetch(what):
    out, page, key = [], 1, os.environ.get('DATA_GO_KR_KEY', '').strip()
    while True:
        query = {'page': page, 'perPage': 1000}
        if key: query['serviceKey'] = urllib.parse.unquote(key)
        req = urllib.request.Request(API + what + '?' + urllib.parse.urlencode(query))
        if not key: req.add_header('Authorization', 'Infuser saved-in-the-environment')
        try:
            body = json.load(urllib.request.urlopen(req, timeout=60))
        except urllib.error.HTTPError as e:
            if e.code == 401: sys.exit('키 없음: 공공데이터 인증키가 없거나 틀립니다. 아무 파일도 바꾸지 않았습니다.')
            sys.exit(f'API 오류 {e.code}. 아무 파일도 바꾸지 않았습니다.')
        out += body['data']
        if not body['data'] or len(out) >= body['totalCount']: return out
        page += 1


def text(s, k):
    return ' '.join(str(s.get(k) or '').split())


def place(by, sid):
    """광주면 구 이름 또는 '5개 구', 아니면 None. 경기도 광주시와 옛 전남은 뺍니다."""
    by = re.sub(r'^(\(재\)|재단법인)\s*', '', by)
    if by in ('광주교통공사', '광주환경공단', '광주신용보증재단'): return '5개 구'
    m = re.match(r'(광주광역시|전남광주통합특별시)\s*', by)
    if not m: return None
    rest = by[m.end():]
    for g in GU:
        if rest.startswith(g): return g
    if sid.startswith(('646', '849')): return None
    return '5개 구' if rest in ('', '교육청', '도시공사', '경제진흥상생일자리재단') else None


def last_date(t):
    """글에 적힌 마지막 날짜. '2026.1.5.~예산 소진'처럼 시작일만 있으면 None."""
    ends = []
    for m in re.finditer(r'(20\d\d)\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})', t):
        if re.match(r'\s*[일.]*\s*(\([^)]*\))?\s*[~∼～]', t[m.end():]): continue
        try: ends.append(datetime.date(*map(int, m.groups())))
        except ValueError: pass
    return max(ends, default=None)


def age(c):
    lo, hi = c.get('JA0110') or 0, c.get('JA0111') or 0
    if not 0 < hi < 120: hi = 0
    if lo and hi: return f'{lo}~{hi}세', lo, hi
    if lo: return f'{lo}세 이상', lo, 200
    if hi: return f'{hi}세 이하', 0, hi
    return '원자료에 없음', 0, 200


def key(name):
    return re.sub(r'\([^)]*\)|20\d\d년?|[^가-힣A-Za-z0-9]', '', name)


def svc(link):
    m = re.search(r'(?:svcId=|dtlEx/)(\w+)', link)
    return m[1] if m else None


def duplicate(name, gu, link, rows):
    """팀 표와 겹치는 줄을 찾아 머리말을 만듭니다."""
    k, similar = key(name), None
    for r in rows:
        h = key(r['지원'])
        if svc(link) and svc(link) == svc(r['링크']): return f"[중복: 팀 표 {r['번호']}번 {r['지원']} (같은 서비스 번호)] "
        other = r['지역'] in GU and gu in GU and r['지역'] != gu
        if other: continue
        if k == h or (min(len(k), len(h)) >= 6 and (k in h or h in k)): return f"[중복 가능: 팀 표 {r['번호']}번 {r['지원']}] "
        score = difflib.SequenceMatcher(None, k, h).ratio()
        if score >= 0.6 and (not similar or score > similar[0]): similar = (score, r)
    return f"[비슷: 팀 표 {similar[1]['번호']}번 {similar[1]['지원']}] " if similar else ''


# 이름으로만 고른 상황 표시. 앱의 '더 고르기' 이름을 따르고, 틀릴 수 있어 사람이 확인합니다.
TAGS = {
    '장애': '장애', '농어촌': '농업|농가|농기계|농자재|농어|영농|어업|어가|축산|임업',
    '군 복무': '군인|장병|입영|입대|제대군|군 ?복무', '가족돌봄': '가족 ?돌봄',
    '결혼·신혼': '결혼|신혼', '학자금·교육': '장학|학자금|대학|학교|교육비',
    '전세·보증금': '전세|보증금', '건강·마음건강': '마음|심리|정신|건강|의료|질환|진료|검진',
    '창업': '창업', '아이·임신': '출산|임산|임신|산모|신생아|영유아|아동|아이|난임|다자녀|육아|보육',
    '청소년': '청소년', '어르신': '어르신|노인|경로|치매', '보훈': '보훈|유공자|참전',
}


def tag(row):
    found = [t for t, p in TAGS.items() if re.search(p, row['지원'])]
    if found and '[상황: ' not in row['공고 확인']:
        row['공고 확인'] = f"[상황: {', '.join(found)}] " + row['공고 확인']


def collect(services, conditions):
    by_id = {c['서비스ID']: c for c in conditions}
    for s in services:
        sid, users = text(s, '서비스ID'), text(s, '사용자구분')
        gu = place(text(s, '소관기관명'), sid)
        if not gu or (users and not re.search('개인|가구|소상공인', users)): continue
        until = last_date(text(s, '신청기한'))
        ages, lo, hi = age(by_id.get(sid, {}))
        if (until and until < TODAY) or lo > 39 or hi < 19: continue
        yield sid, gu, ages, s


def money(t):
    return set(re.findall(r'\d[\d,.]*\s*(?:천만|백만|만|억|천)?\s*원', t.replace(' ', '')))


def main():
    p = argparse.ArgumentParser()
    here = os.path.dirname(os.path.abspath(__file__))
    p.add_argument('--team', default=os.path.join(here, '..', '..'))
    p.add_argument('--out', default=os.path.join(here, 'output', 'candidates.csv'))
    a = p.parse_args()
    team_list = os.path.join(a.team, 'data', 'list.csv')
    seed = a.out if os.path.exists(a.out) else os.path.join(a.team, 'data', 'collector', 'output', 'candidates.csv')

    def read(path):
        with open(path, encoding='utf-8-sig', newline='') as f:
            r = csv.DictReader(f)
            return r.fieldnames, list(r)

    head, rows = read(team_list)
    _, cands = read(seed)
    found = {sid: rest for sid, *rest in collect(fetch('serviceList'), fetch('supportConditions'))}

    changed = []
    for c in cands:
        sid = svc(c['링크'])
        if sid not in found: continue
        _, ages, s = found[sid]
        now = text(s, '지원내용')
        diff = []
        if money(c['받는 것']) - money(now): diff.append('금액')
        if ages != '원자료에 없음' and c['나이'] not in (ages, '원자료에 없음'): diff.append(f'나이(API {ages})')
        note = f"[{TODAY} API와 다름: {', '.join(diff)}] "
        if diff and f"API와 다름: {', '.join(diff)}]" not in c['공고 확인']:
            c['공고 확인'] = note + c['공고 확인']
            changed.append(c['지원'])

    have = {svc(c['링크']) for c in cands}
    in_list = {svc(r['링크']) for r in rows} - {None}
    number = max(int(r['번호']) for r in rows + cands)
    new = []
    for sid, (gu, ages, s) in found.items():
        if sid in have or sid in in_list: continue
        number += 1
        name, link = text(s, '서비스명'), text(s, '상세조회URL')
        dup = duplicate(name, gu, link, rows)
        row = dict.fromkeys(['승인', *head], '원자료에 없음')
        row.update({
            '승인': '', '번호': number, '시기': '정하지 않음', '분야': '혜택', '세부 분야': '없음',
            '지원': name, '운영': '시' if gu == '5개 구' else '구', '지역': gu, '나이': ages,
            '그 밖의 조건': text(s, '지원대상') or '원자료에 없음', '받는 것': text(s, '지원내용') or '원자료에 없음',
            '신청 시기': text(s, '신청기한') or '원자료에 없음', '상태': '확인 필요', '확인 수준': '공식',
            '공고 확인': f'{dup}미확인. {TODAY} 보조금24 API 값 그대로, 공고 원문 대조 전. 출처: {link}',
            '함께 받을 수 없는 번호': '', '공고 문장': '', '링크': link,
        })
        new.append(row)

    for row in cands + new: tag(row)

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, ['승인', *head])
        w.writeheader()
        w.writerows(cands + new)
    marked = sum(bool(re.search(r'\[(중복|비슷)', r['공고 확인'])) for r in new)
    print(f'{TODAY} 새 후보 {len(new)}건(중복·비슷 표시 {marked}건), 기존 후보 중 값이 달라진 것 {len(changed)}건 → {a.out}')
    for r in new[:20]: print(' -', r['번호'], r['지역'], r['지원'])


main()
