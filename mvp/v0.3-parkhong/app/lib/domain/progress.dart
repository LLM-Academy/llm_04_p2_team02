/// 담은 지원이 어디까지 왔는지, 언제 무엇을 물어볼지. AI 없이 날짜로만 정합니다.
///
/// 실제로 신청했는지는 앱이 알 수 없어서, 짐작하지 않고 이용자에게 물어봅니다.
library;

import 'catalog.dart';
import 'result.dart';
import 'support.dart';
import 'util.dart';

enum Stage {
  picked('신청 전'),
  applying('신청 중'),
  waiting('결과 기다리는 중'),
  selected('선정됐어요'),
  done('받았어요'),

  /// 떨어졌거나 때를 놓쳐서, 다음에 열릴 때 알려주기로 한 것.
  later('다음에 알려드려요');

  const Stage(this.text);
  final String text;

  /// 지금 진행 중인지.
  bool get active => this != done && this != later;
}

class Progress {
  const Progress(this.stage, {required this.since, this.on, this.seen, this.asked = false, this.data});

  final Stage stage;

  /// 이 단계가 된 날.
  final DateTime since;

  /// 결과를 기다리면 발표일, 선정됐으면 약정이나 서류를 낼 기한. 모르면 null.
  final DateTime? on;

  /// "아직이에요"라고 마지막으로 답한 날.
  final DateTime? seen;

  /// 확인할 것을 물어봤는지.
  final bool asked;

  /// 이 단계가 될 때 쓰던 자료의 버전. 그 뒤에 자료가 바뀌었는지 가릴 때 씁니다.
  final String? data;

  Progress copyWith({DateTime? seen, bool? asked}) => Progress(stage, since: since, on: on, seen: seen ?? this.seen, asked: asked ?? this.asked, data: data);
  Progress withDate(DateTime? on) => Progress(stage, since: since, on: on, asked: asked, data: data);

  Json toJson() => {'stage': stage.name, 'since': isoDate(since), if (on != null) 'on': isoDate(on!), if (seen != null) 'seen': isoDate(seen!), if (asked) 'asked': true, 'data': ?data};

  static Progress fromJson(Json j) => Progress(
        Stage.values.byName(j['stage']),
        since: DateTime.parse(j['since']),
        on: j['on'] == null ? null : DateTime.parse(j['on']),
        seen: j['seen'] == null ? null : DateTime.parse(j['seen']),
        asked: j['asked'] == true,
        data: j['data'],
      );
}

/// 물어볼 것의 종류. 같은 날이면 뒤에 있는 것이 더 급합니다.
enum CheckKind { start, finish, result, contract, reopen, endsSoon, missed }

typedef Check = ({DateTime on, CheckKind kind});

/// 이 단계에서 물어볼 날들. 날짜 순서입니다.
List<Check> checksOf(Support x, Progress p) {
  final end = _endOf(x, p), on = p.on, out = <Check>[];
  void add(DateTime? base, List<int> days, CheckKind kind) {
    if (base != null) out.addAll([for (final n in days) (on: addDays(base, n), kind: kind)]);
  }

  switch (p.stage) {
    case Stage.picked || Stage.applying:
      add(p.since, const [3, 7], p.stage == Stage.picked ? CheckKind.start : CheckKind.finish);
      add(end, const [-3, -1, 0], CheckKind.endsSoon);
      add(end, const [1], CheckKind.missed);
      if (end != null) out.removeWhere((c) => c.on.isAfter(end) && c.kind != CheckKind.missed);
    case Stage.waiting:
      on == null ? add(p.since, const [14, 30], CheckKind.result) : add(on, const [0, 3], CheckKind.result);
    case Stage.selected:
      on == null ? add(p.since, const [3, 7], CheckKind.contract) : add(on, const [-3, -1, 0, 1], CheckKind.contract);
    case Stage.later:
      add(nextOpening(x, addDays(p.since, 1))?.expected, const [-7, 0], CheckKind.reopen);
    case Stage.done:
  }
  out.removeWhere((c) => !c.on.isAfter(p.since));
  return stableSorted(out, (a, b) => a.on != b.on ? a.on.compareTo(b.on) : a.kind.index - b.kind.index);
}

/// 오늘까지 물어봤어야 하는데 아직 답하지 않은 것. 없으면 null.
CheckKind? questionOf(Support x, Progress p, DateTime today) {
  final due = checksOf(x, p).where((c) => !c.on.isAfter(today) && (p.seen == null || c.on.isAfter(p.seen!)));
  return due.isEmpty ? null : due.last.kind;
}

String _day(DateTime d) => '${d.month}월 ${d.day}일';

/// 물어보는 말.
String questionText(CheckKind kind, Support x, Progress p, DateTime today) {
  int left(DateTime d) => daysBetween(today, d);
  return switch (kind) {
    CheckKind.start => '담아 둔 지원이에요. 살펴보셨나요?',
    CheckKind.finish => '신청하던 지원이에요. 끝내셨나요?',
    CheckKind.endsSoon => switch (left(x.endsOn!)) { <= 0 => '${x.endsText(today)}. 신청하셨나요?', 1 => '${x.endsText(today)}. 이어서 해 볼까요?', final n => '$n일 남았어요. 이어서 해 볼까요?' },
    CheckKind.missed => '${_day(x.endsOn!)}에 끝났어요. 신청하셨나요?',
    CheckKind.result => '${p.on != null && left(p.on!) == 0 ? '오늘 결과가 나오는 날이에요.' : '결과가 나왔나요?'} 문자, 메일, 누리집을 확인해 보세요.',
    CheckKind.contract when p.on != null && left(p.on!) < 0 => '${_day(p.on!)}이 기한이었어요. 약정이나 서류를 내셨나요?',
    CheckKind.contract => '${p.on == null ? '약정이나 서류를 낼 기한이 있는지 확인하셨나요?' : '${_day(p.on!)}까지 약정이나 서류를 내야 해요.'} 놓치면 포기한 것으로 볼 수 있어요.',
    CheckKind.reopen => openedText(nextOpening(x, addDays(p.since, 1))!.last),
  };
}

/// 다음에 할 일을 짧게. 예: 신청 시작하기. 지킬 날이 지났으면 어떻게 됐는지 알려 달라고 합니다.
String nextText(Support x, Progress p, DateTime today) {
  final due = dueOf(x, p), late = due != null && due.isBefore(today);
  return switch (p.stage) {
    Stage.picked || Stage.applying when late => '신청했는지 알려주기',
    Stage.picked => x.ask.isNotEmpty && !p.asked ? '물어보기' : '신청 시작하기',
    Stage.applying => '신청 끝내기',
    Stage.waiting => due == null ? '결과 기다리기' : late ? '결과 확인하기' : '${_day(due)} 결과 보기',
    Stage.selected => due == null ? '약정·서류 챙기기' : late ? '서류를 냈는지 알려주기' : '${_day(due)}까지 서류 내기',
    Stage.done => '받았어요',
    Stage.later => '다음에 열릴 때 보기',
  };
}

/// 이 단계에서 지켜야 할 날. 없으면 null.
DateTime? dueOf(Support x, Progress p) => p.stage == Stage.picked || p.stage == Stage.applying ? _endOf(x, p) : p.on;

/// 끝나는 날. 담기 전에 이미 지난 날이면 지난번 신청의 마감일이므로 쓰지 않습니다.
DateTime? _endOf(Support x, Progress p) => x.endsOn != null && x.endsOn!.isBefore(p.since) ? null : x.endsOn;

/// "D-2", 오늘이면 "오늘". 한 달보다 멀거나 지났으면 빈 글.
String dDay(DateTime? due, DateTime today) {
  final n = due == null ? -1 : daysBetween(today, due);
  return n < 0 || n > 31 ? '' : n == 0 ? '오늘' : 'D-$n';
}

/// 할 일 차례: 지킬 날이 가까운 것부터, 그다음은 조건이 맞아 보이는 것부터.
List<(Support, Progress)> planOrder(Iterable<(Support, Progress)> items) {
  final never = DateTime(9999); // 정해진 날이 없으면 맨 뒤
  return stableSorted(items, (a, b) {
    final due = (dueOf(a.$1, a.$2) ?? never).compareTo(dueOf(b.$1, b.$2) ?? never);
    return due != 0 ? due : compareVerdict(a.$1, b.$1);
  });
}

// ── 다음에 열릴 때 ──

/// 지난번에 열린 날로 셈한 다음 때. 올해도 같은 날 열린다는 뜻이 아니라, 공고를 확인해 볼 때입니다.
({DateTime expected, DateTime last})? nextOpening(Support x, DateTime from) {
  ({DateTime expected, DateTime last})? best;
  for (final d in x.opens) {
    var next = DateTime(from.year, d.month, d.day);
    if (next.isBefore(from)) next = DateTime(from.year + 1, d.month, d.day);
    if (next.isAfter(d) && (best == null || next.isBefore(best.expected))) best = (expected: next, last: d);
  }
  return best;
}

String openedText(DateTime last) => '${last.year}년에는 ${_day(last)}에 열렸어요. 새 공고가 나왔는지 확인해 보세요.';
