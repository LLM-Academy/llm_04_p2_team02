/// 팀 표(팀 저장소의 data/list.csv)에서 "더 고르기"로 보여줄 줄을 앱 자료(assets/data/extra.json)의 모양으로 바꿉니다.
library;

import 'package:gwangcle/domain/json.dart';

/// 고르는 말의 열쇠 → 팀 표의 값. 창업만 "분야" 칸이고, 나머지는 "세부 분야" 칸입니다.
const teamGroups = {
  'marry': '결혼·신혼', 'school': '학자금·교육', 'army': '군 복무', 'caring': '가족돌봄 청년', 'disability': '장애', //
  'fraud': '전세사기·보증금', 'mind': '건강·마음건강', 'startup': '창업', 'farm': '농어촌',
};

/// 팀 표에 아직 없어서 앱에만 있는 묶음. 자료는 tool/extra_app.json에 있습니다.
const appGroups = {'multi': '다문화 가족'};

const _icons = {'marry': 'ring', 'school': 'cap', 'army': 'flag', 'caring': 'care', 'disability': 'wheel', 'fraud': 'home', 'mind': 'health', 'startup': 'rocket', 'farm': 'leaf'};
const _gu = {'북구', '광산구', '서구', '동구', '남구'};
const _nothing = {'', '-', '확인한 자료에 조건 없음', '표에 조건 없음', '미확인', '나이 제한 없음', '나이 제한 표시 없음', '확인 필요', '원자료에 없음'};

List<Json> convertTeamList(String csv) {
  final rows = parseCsv(csv), head = rows.first;
  const need = ['번호', '분야', '세부 분야', '지원', '운영', '지역', '나이', '취업·소득', '그 밖의 조건', '전입일 조건', '받는 것', '신청 시기', '상태', '확인 수준', '공고 확인', '공고 문장', '링크'];
  final lost = need.where((n) => !head.contains(n));
  if (lost.isNotEmpty) throw FormatException('팀 표에 없는 칸: ${lost.join(', ')}');
  return [
    for (final row in rows.skip(1))
      if (_group({for (final (i, h) in head.indexed) h: row[i].trim()}) case (final group, final r)?) _item(group, r),
  ];
}

(String, Map<String, String>)? _group(Map<String, String> r) {
  for (final MapEntry(:key, :value) in teamGroups.entries) {
    if (key == 'startup' ? r['분야'] == value : r['분야'] == '혜택' && r['세부 분야'] == value) return (key, r);
  }
  return null;
}

Json _item(String group, Map<String, String> r) {
  final name = r['지원']!, when = r['신청 시기']!, state = r['상태']!, level = r['확인 수준']!, check = r['공고 확인']!;
  final (:min, :max, text: age) = ageOf(r['나이']!);
  final other = r['그 밖의 조건']!, loan = RegExp(r'^빌리는 돈\([^)]*\)(?! 포함)[.,]?\s*').firstMatch(other);
  String? line(String label, String value) => _nothing.contains(value) ? null : '$label: $value';
  // "접수 예정"에 함께 적힌 "~까지"는 이미 받는 사람의 기한이라 쓰지 않습니다.
  final windows = [if (state.startsWith('접수')) for (final w in windowsOf(when)) if (state != '접수 예정' || w[0] != null) w];
  final opened = state == '올해 마감' ? RegExp(r'2026년 (?:각화 )?(\d{1,2})/(\d{1,2})~').firstMatch(when) ?? RegExp(r'2026년 (\d{1,2})/(\d{1,2})~').firstMatch(when) : null;
  return {
    'id': int.parse(r['번호']!),
    'group': group,
    'name': name,
    'short': _short(name),
    'icon': _icons[group],
    'by': r['운영'],
    if (_gu.contains(r['지역'])) 'gu': r['지역'],
    'min': ?min,
    'max': ?max,
    'ask': [
      ?line('나이', age),
      ?line('대상', r['취업·소득']!),
      ?line('조건', loan == null ? other : other.substring(loan.end)),
      ?line('사는 곳', r['전입일 조건']!),
      if (state == '확인 필요') '지금 신청을 받는지 확인하세요.',
    ],
    'get': r['받는 것'],
    'when': when,
    'state': switch (state) { '올해 마감' => 'closed', '공고 예정' => 'soon', _ => 'open' },
    if (windows.isNotEmpty) 'windows': windows,
    if (opened != null) 'opens': ['2026-${opened[1]!.padLeft(2, '0')}-${opened[2]!.padLeft(2, '0')}'],
    if (loan != null) 'loan': 1,
    if (!level.contains('공식')) 'level': level.contains('기사') ? '기사' : level.contains('블로그') ? '블로그' : '안내 글',
    'read': ?readOf(check),
    if (RegExp(r'^(\d{1,2})/(\d{1,2})').firstMatch(check) case final m?) 'on': '2026-${m[1]!.padLeft(2, '0')}-${m[2]!.padLeft(2, '0')}',
    if (r['공고 문장']!.isNotEmpty) 'quote': r['공고 문장'],
    'url': r['링크'],
  };
}

/// "공고 확인" 칸. 팀원이 공고나 공식 발표를 직접 열어 봤으면 all, 일부만 그렇게 확인했으면 part, 아니면 null.
String? readOf(String check) {
  if (!RegExp(r'(?<!조사 도우미가 )본문 확인').hasMatch(check)) return null;
  return RegExp('조사 도우미|요약만 확인|블로그|민간 사이트').hasMatch(check) ? 'part' : 'all';
}

/// 나이 칸. 숫자로 가릴 수 있는 것만 [min]과 [max]로 옮기고, 나머지는 글로 남깁니다.
({int? min, int? max, String text}) ageOf(String text) {
  if (RegExp(r'^(\d+)~(\d+)세$').firstMatch(text) case final m?) return (min: int.parse(m[1]!), max: int.parse(m[2]!), text: '');
  if (RegExp(r'^(\d+)세 이상$').firstMatch(text) case final m?) return (min: int.parse(m[1]!), max: null, text: '');
  if (RegExp(r'^(?:대표 )?(\d+)세 이하$').firstMatch(text) case final m?) return (min: null, max: int.parse(m[1]!), text: '');
  return (min: null, max: null, text: text.contains('미확인') ? '' : text);
}

/// 신청 시기에 적힌 접수 기간들. [시작, 끝]이고 적혀 있지 않으면 null.
/// "2027-01-04~04-30, 07-01~10-30"처럼 해를 한 번만 적은 것은 앞의 해를 씁니다.
List<List<String?>> windowsOf(String when) {
  final out = <List<String?>>[];
  String? year;
  final pattern = RegExp(r'(?:(\d{4})-)?(\d{2}-\d{2})~(?:(\d{4})-)?(\d{2}-\d{2})|(\d{4}-\d{2}-\d{2})(?:\s*\d{1,2}시)?(까지|부터)');
  for (final m in pattern.allMatches(when)) {
    if (m[5] != null) {
      out.add(m[6] == '까지' ? [null, m[5]] : [m[5], null]);
      continue;
    }
    final from = m[1] ?? year;
    if (from == null) continue;
    final to = m[3] ?? from;
    year = to;
    out.add(['$from-${m[2]}', '$to-${m[4]}']);
  }
  return out;
}

String _short(String name) {
  final plain = name.replaceAll(RegExp(r'\([^)]*\)'), '').replaceAll(RegExp(r'\s+'), ' ').trim();
  return plain.length <= 24 ? plain : '${plain.substring(0, 23).trimRight()}…';
}

/// 따옴표 안의 쉼표와 줄바꿈까지 읽는 CSV.
List<List<String>> parseCsv(String text) {
  final rows = <List<String>>[], cell = StringBuffer();
  var row = <String>[], quoted = false;
  void end() {
    row.add('$cell');
    cell.clear();
  }

  final s = text.startsWith('\uFEFF') ? text.substring(1) : text;
  for (var i = 0; i < s.length; i++) {
    final c = s[i];
    if (quoted) {
      if (c != '"') {
        cell.write(c);
      } else if (i + 1 < s.length && s[i + 1] == '"') {
        cell.write('"');
        i++;
      } else {
        quoted = false;
      }
    } else if (c == '"') {
      quoted = true;
    } else if (c == ',') {
      end();
    } else if (c == '\n') {
      end();
      rows.add(row);
      row = [];
    } else if (c != '\r') {
      cell.write(c);
    }
  }
  if (cell.isNotEmpty || row.isNotEmpty) {
    end();
    rows.add(row);
  }
  return rows;
}
