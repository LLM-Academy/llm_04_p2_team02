/// "몇 가지 더": 지원마다 따로 보는 조건을 묻고, 답으로 맞음과 어려움을 가립니다. AI가 아니라 정해진 규칙입니다.
///
/// 무엇을 묻고 얼마가 기준인지는 자료(youth.json의 more 칸)에 있습니다. 답은 앱을 켜 둔 동안만 가지고 있고, 저장하거나 보내지 않습니다.
library;

import 'json.dart';
import 'support.dart';
import 'util.dart';

/// 질문 → 고른 값들. 범위로 묻는 질문의 값은 "25000:30000"처럼 적습니다. (앞보다 많고 뒤까지)
typedef MoreAnswers = Map<String, Set<String>>;

const moreUnknown = 'unknown', moreNone = 'none';

class MoreQuestion {
  const MoreQuestion(this.key, this.title, this.options, {this.hint = '', this.many = false});
  final String key, title, hint;
  final List<(String value, String label)> options;

  /// 여러 개를 고를 수 있는지.
  final bool many;
}

// ── 질문의 종류 ──

/// 숫자 범위로 묻는 질문: 제목, 도움말, 숫자를 읽는 법.
final _ranges = <String, (String, String, String Function(int))>{
  'deposit': ('보증금은 얼마인가요?', '구하는 집이나 지금 사는 집의 보증금이에요.', _man),
  'tenure': ('지금 회사에 얼마나 다녔나요?', '', (n) => '$n개월'),
  'wage': ('한 달 월급은 얼마인가요?', '세금을 떼기 전 금액이에요.', _wage),
  'hours': ('일주일에 몇 시간 일하나요?', '', (n) => '$n시간'),
  'size': ('회사 직원은 몇 명인가요?', '', (n) => '$n명'),
};

/// 네, 아니요로 묻는 질문: 제목, 맞을 때, 어려울 때.
const _yesNo = <String, (String, String, String)>{
  'head': ('세대주이거나 곧 세대주가 되나요?', '세대주이거나 세대주가 될 예정입니다.', '세대주이거나 세대주가 될 예정이어야 해요.'),
  'regular': ('정규직인가요?', '정규직입니다.', '정규직이어야 해요.'),
  'kosaf': ('한국장학재단 학자금 대출이 있나요?', '한국장학재단 학자금 대출이 있습니다.', '한국장학재단 학자금 대출이 있어야 해요.'),
  'lived': ('', '', ''), // 날짜와 구를 넣어 만듭니다.
  apartKey: ('', '부모님과 따로 삽니다.', '부모님과 따로 살아야 해요.'),
};

/// 참여하거나 받은 것. 이 차례대로 보여줍니다.
const moreHistory = <String, String>{
  'pass13': '청년13(일+삶)통장',
  'emergency': '비상금통장',
  'asset': '다른 자산형성 지원 (청년내일저축계좌 등)',
  'seekpay': '구직활동수당, 드림수당',
  'workexp': '일경험드림',
  'kua': '국민취업지원제도 (참여 중이거나 끝난 지 6개월 안 됨)',
  'kuaOld': '국민취업지원제도 (끝난 지 6개월 지남)',
  'dole': '실업급여 (지금 받는 중)',
};

const _order = ['deposit', 'head', 'tenure', 'wage', 'hours', 'regular', 'size', 'kosaf', 'lived', 'history'];
const _short = {
  'deposit': '보증금', 'head': '세대주', 'tenure': '다닌 기간', 'wage': '월급', 'hours': '일하는 시간', 'regular': '정규직', 'size': '직원 수', 'kosaf': '학자금 대출', 'lived': '산 기간', 'history': '참여 이력', //
};
/// 팝업이 아니라 조건 고르기에서 묻는 것.
const apartKey = 'apart';
const moreKeys = {..._order, apartKey};

/// 3077086 → 307만 7,086원
String _wage(int n) => n % 10000 == 0 ? '${comma(n ~/ 10000)}만 원' : '${n ~/ 10000}만 ${comma(n % 10000)}원';

/// 25000(만 원) → 2억 5천만 원
String _man(int n) {
  final eok = n ~/ 10000, rest = n % 10000;
  return '${[
    if (eok > 0) '$eok억',
    if (rest > 0) rest % 1000 == 0 ? '${rest ~/ 1000}천만' : '${comma(rest)}만',
  ].join(' ')} 원';
}

String _date(String iso) {
  final d = DateTime.parse(iso);
  return '${d.year}년 ${d.month}월 ${d.day}일';
}

List<Json> checksIn(Json s) => (s['more'] as List? ?? const []).cast<Json>();

/// 이 지원들에 필요한 질문만 모읍니다. 같은 질문은 한 번만 묻고, 기준이 다르면 칸을 나눕니다.
List<MoreQuestion> moreQuestionsFor(Iterable<Json> supports) {
  final byKey = <String, List<(Json, Json)>>{};
  for (final s in supports) {
    for (final c in checksIn(s)) {
      if (_order.contains(c['q'])) (byKey[c['q']] ??= []).add((s, c));
    }
  }
  return [
    for (final key in _order)
      if (byKey[key] case final checks?)
        if (_ranges[key] case (final title, final hint, final read))
          MoreQuestion(key, title, [..._bands(key, [for (final (_, c) in checks) c], read), (moreUnknown, '잘 모르겠어요')], hint: hint)
        else if (key == 'history')
          MoreQuestion(key, '참여했거나 받은 적이 있나요?', [..._past([for (final (_, c) in checks) strings(c['bar'])]), (moreNone, '해당하는 것이 없어요'), (moreUnknown, '잘 모르겠어요')], hint: '해당하는 것을 모두 골라 주세요.', many: true)
        else
          MoreQuestion(key, key == 'lived' ? _livedTitle(checks.first.$1, checks.first.$2) : _yesNo[key]!.$1, const [('yes', '네'), ('no', '아니요'), (moreUnknown, '잘 모르겠어요')]),
  ];
}

String _livedTitle(Json s, Json c) => '${_date(c['date'])} 전부터 ${s['gu']}에 살았나요?';

/// 기준 숫자들을 경계로 칸을 나눕니다. 예: 2억 5천만 원 이하 / 2억 5천만 원 넘고 3억 원 이하 / 3억 원 넘음
List<(String, String)> _bands(String key, List<Json> checks, String Function(int) read) {
  final cuts = <int, bool>{}; // 경계 숫자 → 그 숫자까지 아래 칸에 넣는지
  for (final c in checks) {
    if (c['min'] case final int n) cuts.putIfAbsent(n, () => false);
    if (c['max'] case final int n) cuts.putIfAbsent(n, () => true);
  }
  final at = cuts.keys.toList()..sort();
  final less = key == 'wage' ? '보다 적음' : ' 안 됨';
  String upper(int n) => cuts[n]! ? '${read(n)} 이하' : '${read(n)}$less';
  return [
    (':${at.first}', upper(at.first)),
    for (var i = 1; i < at.length; i++) ('${at[i - 1]}:${at[i]}', '${read(at[i - 1])} ${cuts[at[i - 1]]! ? '넘고' : '이상'} ${upper(at[i])}'),
    ('${at.last}:', '${read(at.last)} ${cuts[at.last]! ? '넘음' : '이상'}'),
  ];
}

List<(String, String)> _past(List<List<String>> bars) {
  final used = {for (final b in bars) ...b};
  // 언제 끝났는지 따로 보는 지원이 없으면 국민취업지원제도를 한 칸으로 묻습니다.
  final together = bars.every((b) => b.contains('kua') == b.contains('kuaOld'));
  // 끝난 지 6개월이 지난 사람이 고를 칸도 있어야 합니다.
  final show = {...used, if (used.contains('kua')) 'kuaOld'};
  return [
    for (final MapEntry(:key, :value) in moreHistory.entries)
      if (show.contains(key))
        if (!together || !key.startsWith('kua')) (key, value) else if (key == 'kua') ('kua+kuaOld', '국민취업지원제도'),
  ];
}

// ── 판정 ──

/// 조건 하나의 결과. ok가 null이면 아직 모름. text는 맞을 때의 말이나 어려운 이유.
({bool? ok, String text}) _judge(Json s, Json c, MoreAnswers more) {
  const none = (ok: null, text: '');
  final key = c['q'] as String, picked = more[key];
  if (picked == null || picked.isEmpty || picked.contains(moreUnknown)) return none;
  if (key == 'history') {
    final had = {for (final v in picked) ...v.split('+')};
    for (final code in strings(c['bar'])) {
      if (had.contains(code)) return (ok: false, text: code == 'dole' ? '실업급여를 받는 중이라 어려워요.' : '${moreHistory[code]!.replaceFirst(RegExp(r' \(.*\)$'), '')} 이력이 있어서 어려워요.');
    }
    return (ok: true, text: '함께 받을 수 없는 참여 이력이 없습니다.');
  }
  if (_ranges[key] case (_, _, final read)) {
    final [from, to] = picked.first.split(':');
    final lo = from.isEmpty ? -1 : int.parse(from), hi = to.isEmpty ? 1 << 30 : int.parse(to);
    final min = c['min'] as int?, max = c['max'] as int?;
    final what = switch (key) { 'deposit' => '보증금이', 'wage' => '월급이', 'size' => '회사 직원이', _ => '' };
    if (min != null && hi <= min) {
      return (
        ok: false,
        text: switch (key) {
          'tenure' => '지금 회사에 ${read(min)} 이상 다녀야 해요.',
          'hours' => '일주일에 ${read(min)} 이상 일해야 해요.',
          'size' => '직원이 ${read(min)} 이상인 회사여야 해요.',
          _ => '$what ${read(min)}보다 적어요.',
        },
      );
    }
    if (max != null && lo >= max) return (ok: false, text: '$what ${read(max)}을 넘어요.');
    if ((min == null || lo >= min) && (max == null || hi <= max)) {
      return (
        ok: true,
        text: switch (key) {
          'tenure' => '지금 회사에 ${read(min!)} 이상 다녔습니다.',
          'hours' => '일주일에 ${read(min!)} 이상 일합니다.',
          'size' => '직원이 ${read(min!)} 이상인 회사입니다.',
          _ when min != null && max != null => '$what ${read(min)}에서 ${read(max)} 사이입니다.',
          _ => max != null ? '$what ${read(max)} 이하입니다.' : '$what ${read(min!)} 이상입니다.',
        },
      );
    }
    return none; // 자료의 기준이 바뀌어 예전 칸으로는 알 수 없음
  }
  final yes = picked.first == 'yes';
  if (key == 'lived') {
    final since = '${_date(c['date'])} 전부터 ${s['gu']}에';
    return (ok: yes, text: yes ? '$since 살았습니다.' : '$since 살았어야 해요.');
  }
  return (ok: yes, text: yes ? _yesNo[key]!.$2 : _yesNo[key]!.$3);
}

/// 답을 지원 하나의 맞는 조건과 확인할 것에 반영합니다. [hard]가 비어 있지 않으면 어려운 이유입니다.
({List<String> yes, List<String> ask, String hard}) applyMore(Json s, MoreAnswers more, {required List<String> yes, required List<String> ask}) {
  if (more.isEmpty) return (yes: yes, ask: ask, hard: '');
  final byText = <String, List<(Json, bool)>>{}, okText = <String>[]; // ask의 글 → 그 글이 묻는 조건들과 맞았는지
  var hard = '';
  for (final c in checksIn(s)) {
    final (:ok, :text) = _judge(s, c, more);
    final sure = c['unsure'] == null; // 기준을 확인하지 못한 조건으로는 맞다고도, 어렵다고도 하지 않음
    for (final t in _doneOf(c)) {
      (byText[t] ??= []).add((c, ok == true && sure));
    }
    if (!sure) continue;
    if (ok == true) okText.add(text);
    if (ok == false && hard.isEmpty) hard = text;
  }
  Iterable<String> left(String t) {
    final checks = byText[t] ?? const [], open = [for (final (c, passed) in checks) if (!passed) c];
    if (checks.isEmpty || open.length == checks.length) return [t];
    // 글 하나에 조건이 여럿이면 남은 조건만 따로 적습니다.
    return open.any((c) => c['alone'] == null) ? [t] : [for (final c in open) c['alone'] as String];
  }

  return (yes: [...yes, ...okText], ask: [for (final t in ask) ...left(t)], hard: hard);
}

List<String> _doneOf(Json c) => switch (c['done']) { final String t => [t], final List list => list.cast(), _ => const [] };

// ── 결과 화면 ──

enum MoreKind {
  ok('맞음'),
  check('확인 필요'),
  hard('어려움');

  const MoreKind(this.label);
  final String label;
}

typedef MoreOutcome = ({Support item, MoreKind kind, String reason});

/// 답한 뒤 지원마다의 결과. [supports]는 답을 반영한 지원, [data]는 그 자료.
List<MoreOutcome> moreOutcomes(Iterable<Support> supports, Map<String, Json> data, MoreAnswers more) {
  final out = <MoreOutcome>[];
  for (final x in supports) {
    final s = data[x.id];
    final checks = [for (final c in s == null ? const <Json>[] : checksIn(s)) if (_order.contains(c['q'])) c];
    if (s == null || checks.isEmpty) continue;
    if (x.hard.isNotEmpty) {
      out.add((item: x, kind: MoreKind.hard, reason: x.hard));
      continue;
    }
    final open = {for (final c in checks) if (_judge(s, c, more).ok == null) _short[c['q']]!};
    final unsure = checks.map((c) => c['unsure']).whereType<String>().firstOrNull;
    out.add(open.isNotEmpty
        ? (item: x, kind: MoreKind.check, reason: '아직 모르는 것이 있어요: ${open.join(', ')}')
        : unsure != null
            ? (item: x, kind: MoreKind.check, reason: unsure)
            : (item: x, kind: MoreKind.ok, reason: x.ask.isEmpty ? '답한 조건은 모두 맞아 보여요.' : '답한 조건은 맞아 보여요. 더 확인할 것이 ${x.ask.length}가지 있어요.'));
  }
  return stableSorted(out, (a, b) => a.item.open != b.item.open ? (a.item.open ? -1 : 1) : a.kind.index - b.kind.index);
}

// ── 자료 검사 ──

/// more 칸의 잘못된 곳.
List<String> checkMore(Json s) {
  final more = s['more'];
  if (more == null) return const [];
  if (more is! List || more.isEmpty || more.any((c) => c is! Json)) return ['more는 질문 목록이어야 합니다.'];
  final asks = strings(s['ask']);
  return [
    for (final c in more.cast<Json>()) ...[
      if (!moreKeys.contains(c['q'])) 'more에 모르는 질문이 있습니다: ${c['q']}',
      if (_ranges.containsKey(c['q']) && (c['min'] is! int && c['max'] is! int || (c['min'] ?? 0) is! int || (c['max'] ?? 0) is! int)) 'more의 ${c['q']}에는 min이나 max 숫자가 있어야 합니다.',
      if (c['q'] == 'history' && (c['bar'] is! List || (c['bar'] as List).isEmpty || !(c['bar'] as List).every(moreHistory.containsKey))) 'more의 history에는 아는 이력 이름만 bar에 적습니다.',
      if (c['q'] == 'lived' && (s['gu'] is! String || c['date'] is! String || DateTime.tryParse(c['date']) == null)) 'more의 lived에는 date가, 지원에는 gu가 있어야 합니다.',
      for (final k in const ['unsure', 'alone']) if (c[k] != null && c[k] is! String) 'more의 $k는 글이어야 합니다.',
      if (_doneOf(c).isEmpty || !_doneOf(c).every(asks.contains)) 'more의 done은 ask에 있는 글과 같아야 합니다. ask를 고쳤으면 함께 고치세요: ${c['q']}',
    ],
  ];
}
