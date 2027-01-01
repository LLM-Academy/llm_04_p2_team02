/// 화면에 보여줄 지원 한 건. 판정까지 끝난 모양입니다.
library;

import 'util.dart';

/// 규칙이 낸 답. 맞는 조건, 확인할 것, 맞지 않는 이유. 맞지 않는 이유가 하나라도 있으면 목록에서 뺍니다.
typedef Judged = ({List<String> yes, List<String> ask, List<String> no});

/// 판정. "대상 아님"은 목록에 넣지 않으므로 없습니다. [none]은 문화 행사처럼 판정하지 않는 것.
enum Verdict {
  ok('맞아 보여요', '조건이 맞아 보여요'),
  check('확인 필요', '확인이 필요해요'),
  none('', '');

  const Verdict(this.short, this.long);
  final String short, long;
}

/// 지원금이 아니라 따로 보여줄 돈.
enum Loan {
  no('', '', ''),
  repay('갚는 대출', '갚아야 하는 대출', '지원금이 아니라 갚아야 하는 대출이에요.'),
  collateral('집을 담보로', '집을 담보로 받는 돈', '지원금이 아니라 집을 담보로 받는 돈이에요.');

  const Loan(this.short, this.long, this.sentence);
  final String short, long, sentence;

  static Loan of(Object? n) => switch (n) { 1 => repay, 2 => collateral, _ => no };
}

/// 공고 문장이 "받는 것"을 되풀이하는 지원. 63건을 읽고 골랐습니다(2026-12-31). 조건이나 대상이 적힌 문장은 근거라서 넣지 않습니다.
const _repeats = {'a6', 'a10', 'a12', 'a21', 's2', 's13', 's29', 'x902', 'x903'};

class Support {
  const Support({
    required this.id,
    required this.field,
    required this.name,
    required this.short,
    required this.icon,
    required this.verdict,
    required this.get,
    required this.when,
    required this.url,
    this.yes = const [],
    this.ask = const [],
    this.quote = '',
    this.source = '',
    this.amount = '',
    this.tag = '',
    this.pay = '',
    this.fund = '',
    this.group = '',
    this.who = '',
    this.month = 0,
    this.elsewhere = false,
    this.open = true,
    this.endsOn,
    this.hours = '',
    this.loan = Loan.no,
    this.conflict = '',
    this.opens = const [],
    this.added,
    this.hard = '',
    this.unclear = false,
    this.soon = false,
    this.note = '',
  });

  final String id;

  /// 분야 (home, money, job, family, shop, senior, culture). 지금 묶을 분야가 없으면 빈 글.
  final String field;
  final String name, short, icon;
  final Verdict verdict;

  /// 맞는 조건과 아직 확인할 것.
  final List<String> yes, ask;

  /// 받는 것, 신청 시기와 방법, 공고에 적힌 문장, 공식 안내 주소.
  final String get, when, quote, url;

  /// 공식 안내가 아닐 때만 적습니다. 예: 기사
  final String source;

  /// 짧은 금액, 작은 꼬리표, 노인복지의 무료·건강보험, 훈련비.
  final String amount, tag, pay, fund;

  /// 노인복지 안의 묶음(돌봄, 건강 등)과 누구를 위한 지원인지(어머니 등).
  final String group, who;

  /// 매달 받는 돈(원). 큰 타일에서 합칩니다.
  final int month;

  /// 다른 구에 있는 시설.
  final bool elsewhere;

  /// 지금 신청을 받는지.
  final bool open;

  /// 신청이나 사업이 끝나는 날.
  final DateTime? endsOn;

  /// 정해진 요일의 정해진 시간에만 하는 지원의 시간. 예: 14~17시
  final String hours;
  final Loan loan;

  /// 함께 받을 수 없는 지원의 id.
  final String conflict;

  /// 공고에 적힌, 지난 신청이 열린 날들.
  final List<DateTime> opens;

  /// 자료에 새로 넣은 날. 처음부터 있던 것은 null.
  final DateTime? added;

  /// "몇 가지 더"의 답으로 보아 어려운 이유. 비어 있으면 어렵지 않거나 아직 모름.
  final String hard;

  /// 접수 중인지 자료로는 알 수 없는 지원.
  final bool unclear;

  /// 아직 열리지 않았고, 앞으로 열린다고 알려진 것.
  final bool soon;

  /// 언제 어떻게 확인했는지. 비어 있으면 자료 전체를 확인한 날을 적습니다.
  final String note;

  /// 공고 문장이 "받는 것"과 같은 말인지. 그런 것은 화면에 두 번 나오지 않게 뺍니다.
  bool get quoteRepeats => _repeats.contains(id.startsWith('x') ? id : dataKey(this));

  /// 목록의 오른쪽에 적는 짧은 말.
  String get mark => soon ? '예정' : verdict.short;

  /// 지금 신청을 받지 않을 때 보여줄 말.
  String get closedText => soon ? '아직 열리지 않았어요' : unclear ? '접수 중인지 확인 필요' : '접수가 끝났어요';

  /// 대출은 지원 건수에 넣지 않고 따로 둡니다.
  bool get aside => loan != Loan.no;

  /// 끝나는 날을 앞두고 하는 말. 예: 오늘 끝나요, 12월 31일에 끝나요, 오늘 14~17시가 마지막이에요
  String endsText(DateTime today) {
    final end = endsOn!, left = daysBetween(today, end);
    final day = left <= 0 ? '오늘' : left == 1 ? '내일' : '${end.month}월 ${end.day}일';
    return hours.isNotEmpty ? '$day $hours가 마지막이에요' : '$day${left > 1 ? '에' : ''} 끝나요';
  }

  /// 한 달 안에 끝나는지. 화면의 "곧 끝나는 지원"에 씁니다.
  bool endsSoon(DateTime today) {
    final end = endsOn;
    if (!open || end == null) return false;
    final days = daysBetween(today, end);
    return days >= 0 && days <= 31;
  }
}

/// 자료 파일에서의 이름. a13(청년), s7(노인복지, 부모님과 본인이 같은 자료를 씀). 앱 안에 규칙으로 적은 지원은 빈 글입니다.
String dataKey(Support x) => switch (x.id[0]) { 'a' => x.id, 'c' || 'd' => 's${x.id.substring(1)}', _ => '' };
