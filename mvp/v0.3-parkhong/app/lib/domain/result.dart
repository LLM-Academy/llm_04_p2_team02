/// 고른 답 → 지원 목록 → 보여줄 순서.
library;

import 'answers.dart';
import 'catalog.dart';
import 'extra_rules.dart';
import 'household.dart';
import 'life_rules.dart';
import 'more.dart';
import 'senior_rules.dart';
import 'support.dart';
import 'tile_layout.dart';
import 'util.dart';
import 'youth_rules.dart';

/// 지원이 있을 수 있는 분야. 문화는 행사라서 따로 다룹니다.
const supportFields = ['home', 'money', 'job', 'family', 'shop', 'senior', 'extra', 'move'];

/// 분야마다 추천 점수와 이유, 비율.
class Ranked {
  Ranked(this.field, this.score, this.why, {required this.bySituation, required this.picked});
  final String field, why;
  final double score;

  /// 고른 상황 때문에 앞에 온 분야인지, 중요하다고 고른 분야인지.
  final bool bySituation, picked;
  int percent = 0;
  double get weight => score + (picked ? 60 : 0);
}

/// 조건을 모두 고른 뒤의 결과. 화면은 이 안의 값만 보여줍니다.
class Result {
  Result._(this.answers, this.catalog, this.today, this.supports, this.culture);

  /// [more]는 "몇 가지 더"의 답. 어려움으로 나온 지원은 지금 살펴볼 지원에서 뺍니다.
  /// [keep]은 내 계획에 담은 지원의 번호. "더 고르기"에서 고르지 않았어도 남깁니다.
  factory Result(Answers a, Catalog catalog, DateTime now, {MoreAnswers more = const {}, Iterable<String> keep = const []}) {
    final today = dateOnly(now), stage = a.stage, job = a.jobNow!, median = medianFor(catalog, today);
    bool? within(int percent) => incomeWithin(a, median, percent);
    final supports = [
      ...familySupports(a, today, within: within, closed: catalog.closedLife),
      ...shopSupports(a, today, closed: catalog.closedLife),
      ...youthSupports(
          catalog,
          YouthInput(
            age: a.age!,
            gu: a.gu!,
            job: job,
            stage: stage,
            here: a[Q.live] == 'yes',
            workGu: a.workplace,
            company: job == 'work' ? a[Q.company] : null,
            income: job == 'work' ? a[Q.income] : null,
            rent: stage == null ? null : a[Q.rent],
            house: stage == null ? null : a[Q.house],
          ),
          now,
          more: {...more, if (apartOf(a) case final v?) apartKey: {v}},
          within: within),
    ];
    supports.addAll(extraSupports(catalog, a, today, keep: keep.toSet()));
    if (a.has('parent')) {
      final same = a[Q.parentSame] == 'yes';
      supports.addAll(stableSorted(
          seniorSupports(
              catalog,
              SeniorInput(
                keyPrefix: 'c',
                age: a.parentAge,
                gu: same ? a.gu : a[Q.parentGu],
                moved: !same || stage != 0,
                home: same ? (a.has('kid') ? 'three' : 'child') : a[Q.parentHome],
                who: _parentName(a),
              ),
              today),
          compareSenior));
    } else if (a.age! >= 60) {
      supports.addAll(stableSorted(seniorSupports(catalog, SeniorInput(keyPrefix: 'd', age: a.age, gu: a.gu, moved: stage != 0), today), compareSenior));
    }
    final culture = [
      for (final e in catalog.events)
        Support(id: e.id, field: 'culture', name: e.name, short: e.name, icon: e.icon, verdict: Verdict.none, get: e.get, when: e.when, url: e.url),
    ];
    return Result._(a.copy(), catalog, today, supports, culture);
  }

  final Answers answers;
  final Catalog catalog;
  final DateTime today;

  /// 대출과 마감된 지원까지 모두.
  final List<Support> supports;
  final List<Support> culture;

  int? get stage => answers.stage;
  String get who => answers.has('parent') ? _parentName(answers) : '';

  /// 65세가 넘으면 글자와 타일을 키웁니다.
  bool get large => answers.age! >= 65;

  /// 지금 살펴볼 지원.
  late final List<Support> now = [for (final x in supports) if (x.open && !x.aside && x.hard.isEmpty) x];
  late final List<Support> closed = [for (final x in supports) if (!x.open && !x.soon) x];

  /// 접수 중이지만 답한 내용으로는 어려워 보이는 지원.
  late final List<Support> hard = [for (final x in supports) if (x.open && x.hard.isNotEmpty) x];
  late final List<Support> ending = [for (final x in now) if (x.endsSoon(today)) x];
  late final Map<String, List<Support>> _byField = {
    'culture': culture,
    for (final f in supportFields) f: stableSorted(now.where((x) => x.field == f), compareVerdict),
    // 고른 묶음에서는 앞으로 열릴 것도 함께 보여줍니다. 건수(now)에는 넣지 않습니다.
    'extra': [for (final x in supports) if (x.field == 'extra' && !x.aside && (x.open || x.soon)) x],
  };

  List<Support> inField(String field) => _byField[field] ?? const [];
  List<Support> loansOf(String field) => [for (final x in supports) if (x.aside && x.field == field && x.hard.isEmpty) x];
  Support find(String id) => findOrNull(id)!;

  /// 날이 바뀌거나 자료가 새로 오면 보고 있던 지원이 없어질 수 있습니다.
  Support? findOrNull(String id) => [...supports, ...culture].where((x) => x.id == id).firstOrNull;

  /// 이사 단계의 할 일. 회사원에게만 맞는 일은 다른 사람에게 빼고 보여줍니다.
  List<String> todosOf(String field) {
    final s = stage;
    if (s == null || const ['home', 'home', 'money', 'job'][s] != field) return const [];
    return [for (final t in catalog.todos[s]) if (answers.jobNow == 'work' || !t.startsWith('회사에 다니면')) t];
  }

  bool present(String field) => inField(field).isNotEmpty || todosOf(field).isNotEmpty;

  /// 지금은 이 사람에게 보여줄 것이 없는 분야.
  late final List<String> others = [for (final f in supportFields) if (!present(f) && f != 'extra') f, if (closed.isNotEmpty || hard.isNotEmpty) 'closed'];

  bool get endingSameDay => {for (final x in ending) x.endsOn!}.length == 1;

  /// "12월 31일에 끝나는 지원"
  String get endingTitle {
    final days = {for (final x in ending) x.endsOn!};
    return days.length == 1 ? '${days.first.month}월 ${days.first.day}일에 끝나는 지원' : '곧 끝나는 지원';
  }

  int get daysLeft => daysBetween(today, stableSorted(ending, (a, b) => a.endsOn!.compareTo(b.endsOn!)).first.endsOn!);

  /// 추천 순서. 맞는지는 규칙이 판정하고, 여기서는 무엇을 먼저 보여줄지만 점수로 정합니다.
  /// AI를 붙일 때는 이 함수만 바꾸면 됩니다. AI가 답하지 않으면 이 점수를 그대로 씁니다.
  late final List<Ranked> recommended = stableSorted([
    for (final f in [...supportFields.where(present), 'culture'])
      () {
        final list = inField(f), end = list.where((x) => x.endsSoon(today)).length, ok = list.where((x) => x.verdict == Verdict.ok).length;
        final s = _situation(f);
        final base = s?.$1 ?? (f == 'culture' ? 8 : 10);
        final extra = list.length * .3 + end;
        return Ranked(
          f,
          base + (f == 'culture' ? 0.0 : (extra < 4 ? extra : 4.0)),
          s?.$2 ??
              (f == 'culture'
                  ? '쉬는 날 가 볼 곳'
                  : end > 0
                      ? '$endingTitle $end건'
                      : ok > 0
                          ? '맞아 보이는 지원 $ok건'
                          : '확인해 볼 지원 ${list.length}건'),
          bySituation: s != null,
          picked: answers.priority.contains(f),
        );
      }(),
  ], (a, b) => b.score.compareTo(a.score));

  /// 중요하다고 고른 분야를 앞으로 옮긴 순서. 비율이 메인화면 타일의 크기가 됩니다.
  late final List<Ranked> rank = () {
    final list = stableSorted(recommended, (a, b) => b.weight.compareTo(a.weight));
    final sum = list.fold(0.0, (n, x) => n + x.weight);
    for (final x in list) {
      x.percent = (x.weight / sum * 100).floor();
    }
    // 합이 100이 되게, 버린 소수점이 큰 것부터 1씩 더합니다.
    final left = 100 - list.fold<int>(0, (n, x) => n + x.percent);
    for (final x in stableSorted(list, (a, b) => (b.weight / sum * 100 - b.percent).compareTo(a.weight / sum * 100 - a.percent)).take(left)) {
      x.percent++;
    }
    return list;
  }();

  /// 타일에 보일지. 따로 고르지 않았으면 지원이 있는 분야와 문화만 보입니다.
  bool shown(String field, Map<String, bool> choice) => choice[field] ?? (field == 'culture' || !others.contains(field));

  /// 메인화면 타일의 자리. [choice]는 마이페이지에서 켜고 끈 분야.
  /// [top]은 맨 앞에 가장 크게 놓을 타일(plan 내 계획, today 오늘의 추천), [picked]는 진행 중인 지원으로 그 분야도 커집니다.
  HomePlan plan(int cols, {Map<String, bool> choice = const {}, String? top, List<Support> picked = const []}) {
    final main = rank.first.field;
    // 문화는 중요하다고 고르거나 맨 앞일 때만 위로 올라가 커집니다.
    final upper = [
      for (final (i, x) in rank.where((x) => x.field == main || shown(x.field, choice)).indexed)
        if (x.field != 'culture' || x.picked || i == 0) x,
    ];
    final cultureUp = upper.any((x) => x.field == 'culture');
    return planHome(
      cols: cols,
      upper: top == null ? [for (final x in upper) (x.field, x.weight)] : _withTop(top, upper, picked),
      tools: [if (!cultureUp && shown('culture', choice)) 'culture', 'chat'],
      due: ending.isNotEmpty,
      extras: [for (final f in others) if (shown(f, choice)) f],
    );
  }

  static List<(String, double)> _withTop(String top, List<Ranked> upper, List<Support> picked) {
    final fields = stableSorted([
      for (final x in upper) (x.field, x.weight + (picked.any((p) => p.field == x.field) ? 20 : 0)),
    ], (a, b) => b.$2.compareTo(a.$2));
    return [(top, fields.first.$2 + 1), ...fields];
  }

  String whyOf(String field) {
    final x = rank.firstWhere((x) => x.field == field);
    return x.bySituation || !x.picked ? x.why : '중요하다고 골라서';
  }

  /// 급한 상황일수록 점수가 큽니다. 같은 분야는 처음 맞는 줄만 씁니다.
  (int, String)? _situation(String field) {
    final a = answers, s = stage;
    return switch (field) {
      'home' when s == 0 => (const {'m1': 60, 'm3': 58, 'later': 44, 'unk': 50}[a[Q.live] == 'no' ? a[Q.when] : null] ?? 60, '이사 전에 할 일이 있어서'),
      'home' when s == 1 => (60, '막 이사해서'),
      'family' when a.has('preg') => (54, a[Q.sex] == 'm' ? '배우자가 임신 중이라서' : '임신 중이라서'),
      'family' when a.has('kid') => (54, '아이를 키워서'),
      'senior' when a.has('parent') && (a.parentAge ?? 65) >= 65 => (48, '${kinObject(who)} 모셔서'),
      'senior' when a.age! >= 65 => (46, '65세가 넘어서'),
      'job' when a.jobNow == 'seek' => (40, '일을 찾고 있어서'),
      'money' when s == 2 => (36, '이사한 첫 달이라서'),
      'job' when s == 3 => (34, '이사하고 3개월 안이라서'),
      'extra' => (42, a.has('wed') && groupsOf(a).length == 1 ? '결혼을 준비해서' : '직접 고른 상황이라서'),
      'shop' when a.jobNow == 'self' => (30, '가게를 해서'),
      _ => null,
    };
  }
}

int compareVerdict(Support a, Support b) => (a.verdict == Verdict.ok ? 0 : 1) - (b.verdict == Verdict.ok ? 0 : 1);

String _parentName(Answers a) => switch (a[Q.who]) { null || '두 분' => '부모님', final w => w };
