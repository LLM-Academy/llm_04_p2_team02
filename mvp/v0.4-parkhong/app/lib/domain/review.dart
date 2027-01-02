/// 추천 점검. 먼저 볼 지원 세 건과 이유, 조심할 것, 먼저 확인할 것을 정합니다.
///
/// 대상인지는 이미 규칙이 판정했습니다. 점검은 순서와 설명만 다루고, 판정과 금액은 바꾸지 않습니다.
/// 조심할 것과 확인할 것은 늘 규칙으로 만들고, AI는 먼저 볼 세 건의 순서와 이유만 맡습니다.
library;

import 'catalog.dart';
import 'result.dart';
import 'support.dart';
import 'util.dart';

/// 먼저 볼 지원 하나와 그 이유.
typedef FirstPick = ({Support item, String reason});

enum CautionKind { together, ending, loan }

class Caution {
  const Caution(this.kind, this.text);
  final CautionKind kind;
  final String text;
}

class Review {
  const Review({required this.byAi, required this.first, required this.cautions, required this.questions});

  /// AI가 순서와 이유를 정했는지. 화면에는 이 값이 true일 때만 AI라고 적습니다.
  final bool byAi;
  final List<FirstPick> first;
  final List<Caution> cautions;

  /// 먼저 볼 지원에서 확인할 것. (지원, 질문, 그 밖에 남은 질문 수)
  final List<(Support, String, int)> questions;
}

const _firstCount = 3;

/// [skip]은 이미 받은 지원처럼 다시 추천하지 않을 것.
Review reviewByRules(Result r, {Set<String> skip = const {}}) => _review(r, pickFirst(r, skip: skip), byAi: false);

Review _review(Result r, List<FirstPick> first, {required bool byAi}) => Review(
      byAi: byAi,
      first: first,
      cautions: _cautions(r),
      questions: [for (final p in first) if (p.item.ask.isNotEmpty) (p.item, p.item.ask.first, p.item.ask.length - 1)],
    );

/// 분야의 추천 점수에, 조건이 맞는지와 곧 끝나는지를 더해 고릅니다. 한 분야만 나오지 않게 이미 고른 분야는 점수를 낮춥니다.
List<FirstPick> pickFirst(Result r, {int count = _firstCount, Set<String> skip = const {}}) {
  final weight = {for (final x in r.rank) x.field: x.weight};
  final left = [for (final x in r.rank) if (x.field != 'culture') ...r.inField(x.field).where((s) => !skip.contains(s.id))];
  final used = <String, int>{};
  double score(Support x) =>
      weight[x.field]! +
      (x.verdict == Verdict.ok ? 20 : 0) +
      (x.endsSoon(r.today) ? 15 : 0) -
      (x.elsewhere ? 30 : 0) -
      x.ask.length * 2 -
      (used[x.field] ?? 0) * 25;

  final first = <FirstPick>[];
  while (first.length < count && left.isNotEmpty) {
    final best = stableSorted(left, (a, b) => score(b).compareTo(score(a))).first;
    left.remove(best);
    used.update(best.field, (n) => n + 1, ifAbsent: () => 1);
    first.add((item: best, reason: _reason(r, best)));
  }
  return first;
}

String _reason(Result r, Support x) {
  final field = r.rank.firstWhere((f) => f.field == x.field);
  return [
    if (x.endsSoon(r.today)) '${x.endsText(r.today)}.',
    if (field.bySituation) '${field.why} 골랐어요.' else if (field.picked) '중요하다고 고른 분야예요.',
    x.verdict == Verdict.ok ? '고른 조건은 모두 맞아 보여요.' : '확인할 것이 ${x.ask.length}가지 있어요.',
  ].join(' ');
}

List<Caution> _cautions(Result r) {
  final loans = [for (final x in r.supports) if (x.open && x.aside && x.hard.isEmpty) x];
  return [
    for (final (a, b) in clashesToTell(r)) Caution(CautionKind.together, conflictText(a, b)),
    if (r.ending.isNotEmpty) Caution(CautionKind.ending, '${r.endingTitle.replaceFirst('끝나는 지원', '끝나는 지원이')} ${r.ending.length}건 있어요.'),
    if (loans.isNotEmpty)
      Caution(CautionKind.loan, '${loans.any((x) => x.loan == Loan.collateral) ? '대출과 주택연금' : '갚아야 하는 대출'} ${loans.length}건은 지원금이 아니라서 따로 두었어요.'),
  ];
}

/// 추천 결과에서 조심하라고 알릴 짝. 대출은 지원과 따로 두므로, 대출이 낀 짝은 그 지원의 화면에서만 알려 줍니다.
List<(Support, Support)> clashesToTell(Result r) => [
      for (final (a, b) in conflictsIn(r.supports.where((x) => x.hard.isEmpty && !x.aside)))
        if (a.open || b.open) (a, b),
    ];

/// 함께 받을 수 없는 지원의 짝. 한쪽이라도 조건에 맞지 않으면 목록에 없으므로 나오지 않습니다.
List<(Support, Support)> conflictsIn(Iterable<Support> items) => [
      for (final a in items)
        for (final b in items)
          if (inConflict(a, b) && a.id.compareTo(b.id) < 0) (a, b),
    ];

/// 함께 받을 수 없는지. 자료에는 한쪽에만 적혀 있어도 서로 마찬가지입니다.
bool inConflict(Support a, Support b) => a.conflict == b.id || b.conflict == a.id;

String conflictText(Support a, Support b) {
  final closed = [for (final x in [a, b]) if (!x.open) x];
  return '${josa(a.name, '과', '와')} ${josa(b.name, '은', '는')} 함께 받을 수 없어요.'
      '${closed.length == 1 ? ' 지금은 ${closed.single.name} 접수가 끝났어요.' : ' 하나를 골라야 해요.'}';
}

// ── AI 점검 ──

const _unsent = {'culture', 'extra'};

/// AI 서버에 보내는 내용. 이름 없이 나이대, 구, 지원 목록만 보냅니다.
/// 부모님과 아이의 나이, 누구를 위한 지원인지는 보내지 않습니다.
/// "더 고르기"의 혜택은 장애나 건강 같은 형편이 드러나므로 통째로 뺍니다.
/// 맞는 조건과 확인할 것의 문장에는 정확한 나이나 형편이 드러날 수 있어(예: 만 39세도 되는지) 개수만 보냅니다.
Json aiRequest(Result r) => {
      'ageBand': '${r.answers.age! ~/ 10 * 10}대',
      'gu': r.answers.gu,
      'today': isoDate(r.today),
      'fields': [for (final x in r.rank) if (!_unsent.contains(x.field)) x.field],
      'supports': [
        for (final x in r.rank)
          if (!_unsent.contains(x.field))
            for (final s in r.inField(x.field))
              {'id': s.id, 'field': s.field, 'name': s.name, 'get': s.get, 'when': s.when, 'verdict': s.verdict.name, 'askCount': s.ask.length, if (s.endsSoon(r.today)) 'endsOn': isoDate(s.endsOn!)},
      ],
    };

final _number = RegExp(r'\d[\d,.]*');
final _confirming = RegExp(r'받을 수 있|받으실 수|받게 됩|대상입니다|대상이에요|대상이 맞|자격이 됩|자격이 돼|받게 [돼되]|받아요|받습니다|받는데|조건[이에] ?맞(아서|아요|으니|습니다)|확정|보장|무조건|틀림없|https?:|www\.');

final _ending = RegExp('끝나|끝납|마감|마지막|서둘러|서두르');
final _fitting = RegExp('조건[이에은] ?(모두 |다 |잘 )?맞아 보');
final _phone = RegExp(r'전화|\d{3,4}-\d{4}');

/// 숫자를 한글로 써서 틀린 금액을 말한 적이 있고, "일자리 분야에서 도움이 돼요"는 어느 지원에나 쓸 수 있는 말입니다. "바우처를 내일 끝나요"처럼 말이 되지 않는 문장도 거릅니다.
final _unwanted = RegExp('[십백천만억] ?원|퍼센트|분야|급하지 않|일정으로|[을를] (오늘|내일|곧) 끝');
final _tomorrow = RegExp('내일(?!배움|채움)');

/// 이유가 끝나는 날이나 조건을 자료와 다르게 말하는지. AI가 실제로 틀린 적이 있어 따로 봅니다.
bool _wrongFact(Support x, String reason, DateTime today) {
  final left = x.endsSoon(today) ? daysBetween(today, x.endsOn!) : null;
  return (_ending.hasMatch(reason) && left == null) ||
      (reason.contains('오늘') && left != 0) ||
      (_tomorrow.hasMatch(reason) && left != 1) ||
      (_fitting.hasMatch(reason) && x.verdict != Verdict.ok) ||
      (reason.contains('전화') && !_phone.hasMatch(x.when));
}

Set<String> _numbers(String text) => {for (final m in _number.allMatches(text)) m[0]!.replaceAll(RegExp(r'[,.]'), '')};

/// AI의 답을 검사합니다. 하나라도 어긋나면 null이고, 그때는 규칙 점검을 그대로 씁니다.
///
/// 답의 모양: {"first": [{"id": "a10", "reason": "12월 31일에 끝나서 먼저 보면 좋아요."}]}
Review? reviewByAi(Result r, Object? answer) {
  final list = answer is Map ? answer['first'] : null;
  if (list is! List || list.isEmpty || list.length > _firstCount) return null;
  final known = {for (final x in r.now) if (x.field.isNotEmpty) x.id: x};
  final first = <FirstPick>[];
  for (final entry in list) {
    if (entry is! Map) return null;
    final item = known.remove(entry['id']); // 목록에 없거나 두 번 나오면 null
    final reason = entry['reason'];
    if (item == null || reason is! String) return null;
    final text = reason.trim();
    if (text.isEmpty || text.length > 80 || _confirming.hasMatch(text) || _unwanted.hasMatch(text) || _wrongFact(item, text, r.today)) return null;
    // 자료에 없는 금액이나 날짜를 지어내지 않았는지
    final facts = _numbers([item.name, item.get, item.when, item.amount, item.fund, ...item.ask, if (item.endsOn != null) '${item.endsOn!.month}월 ${item.endsOn!.day}일'].join(' '));
    if (!facts.containsAll(_numbers(text))) return null;
    first.add((item: item, reason: text));
  }
  return _review(r, first, byAi: true);
}
