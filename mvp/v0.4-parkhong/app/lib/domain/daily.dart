/// 매일 달라지는 것: 오늘의 추천과 하루 한 번 보내는 메시지.
/// 날짜와 규칙으로만 정하므로, 앞으로 며칠 치를 미리 만들어 폰에 맡겨 둘 수 있습니다.
library;

import 'answers.dart';
import 'catalog.dart';
import 'more.dart';
import 'progress.dart';
import 'result.dart';
import 'review.dart';
import 'support.dart';
import 'util.dart';

enum DailyKind {
  ending('곧 끝나는 지원', '곧 끝나는 지원이 있어요'),
  fresh('새로 올라온 지원', '새로 올라온 지원이 있어요'),
  opening('곧 열릴 지원', '곧 열릴 지원이 있어요'),
  maybeOpen('지금쯤 열렸을 지원', '지금쯤 열렸을 지원이 있어요'),
  fit('오늘의 추천', '오늘의 추천이 있어요');

  const DailyKind(this.label, this.title);
  final String label, title;
}

typedef DailyPick = ({Support item, DailyKind kind, String reason});

/// 진행 중인 것이 없을 때 가장 큰 타일에 보여줄 하나. [skip]은 이미 담거나 받은 지원.
///
/// 곧 끝나는 것(7일 안) → 이번 주에 새로 올라온 것 → 곧 열리는 것(14일 안) → 조건이 맞아 보이는 것
///
/// [alarm]이면 알림으로 보낼 것을 고릅니다. 같은 알림이 날마다 가지 않게, 끝나거나 열리는 것은 7일·3일·1일 전과 당일에만 고릅니다.
DailyPick? dailyPick(Result r, {Set<String> skip = const {}, bool alarm = false}) {
  bool now(int left) => !alarm || const [7, 3, 1, 0].contains(left);
  final today = r.today;
  final order = {for (final (i, x) in r.rank.indexed) x.field: i};
  final open = stableSorted(
      [for (final x in r.now) if (!skip.contains(x.id) && !x.elsewhere && order.containsKey(x.field)) x],
      (a, b) => order[a.field] != order[b.field] ? order[a.field]! - order[b.field]! : compareVerdict(a, b));

  final ending = stableSorted([for (final x in open) if (x.endsOn != null && daysBetween(today, x.endsOn!) <= 7 && now(daysBetween(today, x.endsOn!))) x], (a, b) => a.endsOn!.compareTo(b.endsOn!));
  if (ending.isNotEmpty) {
    // 같은 날 끝나는 것이 여럿이면 하루씩 돌아가며, 마지막 이틀에는 가장 앞의 것을 보여줍니다.
    final same = [for (final x in ending) if (x.endsOn == ending.first.endsOn) x], left = daysBetween(today, same.first.endsOn!);
    final x = same[(left <= 1 ? 0 : left - 1) % same.length];
    return (item: x, kind: DailyKind.ending, reason: '${x.endsText(today)}. ${_fits(x)}');
  }

  T turn<T>(List<T> list) => list[dayNumber(today) % list.length];

  final fresh = [for (final x in open) if (x.added != null && !x.added!.isAfter(today) && daysBetween(x.added!, today) < (alarm ? 2 : 7)) x];
  if (fresh.isNotEmpty) {
    final x = turn(fresh);
    return (item: x, kind: DailyKind.fresh, reason: '이번 주에 새로 올라왔어요. ${_fits(x)}');
  }

  // 지난번에 열린 날의 2주 전부터 1주 뒤까지
  final from = addDays(today, -7), until = addDays(today, 14);
  final opening = stableSorted([
    for (final x in r.closed)
      if (!skip.contains(x.id) && !x.aside && x.hard.isEmpty)
        if (nextOpening(x, from) case final next? when !next.expected.isAfter(until) && now(daysBetween(today, next.expected))) (x, next),
  ], (a, b) => a.$2.expected.compareTo(b.$2.expected));
  if (opening.isNotEmpty) {
    final (x, next) = turn(opening);
    return (item: x, kind: next.expected.isAfter(today) ? DailyKind.opening : DailyKind.maybeOpen, reason: openedText(next.last));
  }

  // 조건이 맞아 보이는 것을 날마다 하나씩. 세 건이 안 되면 확인할 것이 있는 지원으로 채웁니다.
  final all = pickFirst(r, count: 20, skip: skip);
  final ok = [for (final p in all) if (p.item.verdict == Verdict.ok) p].take(7);
  final fit = [...ok, ...all.where((p) => p.item.verdict != Verdict.ok).take(ok.length < 3 ? 3 - ok.length : 0)];
  return fit.isEmpty ? null : (item: turn(fit).item, kind: DailyKind.fit, reason: turn(fit).reason);
}

String _fits(Support x) => x.verdict == Verdict.ok ? '고른 조건은 모두 맞아 보여요.' : '확인할 것이 ${x.ask.length}가지 있어요.';

// ── 하루 한 번 보내는 메시지 ──

enum AlarmWhen {
  daily('매일', '챙길 것이 없는 날에는 다음 할 일이나 오늘의 추천을 보내요.'),
  needed('챙길 것이 있는 날만', '마감, 결과 발표, 하던 신청처럼 챙길 것이 있을 때만 보내요.');

  const AlarmWhen(this.text, this.hint);
  final String text, hint;
}

class DayMessage {
  const DayMessage(this.day, this.title, this.body);
  final DateTime day;
  final String title, body;
}

/// 잠금 화면에 이름을 보이면 건강이나 가족 상황이 드러날 수 있는 분야.
bool _isPrivate(Support x) => const {'senior', 'family', 'extra'}.contains(x.field);

/// 그날 보낼 메시지. 보낼 것이 없으면 null.
DayMessage? messageOn(DateTime day, Answers answers, Catalog catalog, Map<String, Progress> progress, AlarmWhen when, {MoreAnswers more = const {}}) {
  final r = Result(answers, catalog, day, more: more, keep: progress.keys), today = r.today;
  final items = [for (final x in r.supports) if (progress[x.id] case final p?) (x, p)];

  // 바로 그날이 물어볼 날인 것
  final due = stableSorted([
    for (final (x, p) in items)
      if (checksOf(x, p).where((c) => c.on == today).lastOrNull case final c?) (x, p, c.kind),
  ], (a, b) => b.$3.index - a.$3.index);
  if (due.isNotEmpty) {
    final (x, p, kind) = due.first;
    return DayMessage(today, due.length == 1 ? '확인할 지원이 있어요' : '확인할 지원이 ${due.length}건 있어요', '${_isPrivate(x) ? '' : '${x.short}: '}${questionText(kind, x, p, today)}');
  }

  // 챙길 것이 없는 날: 할 일이 있는 지원들과 오늘의 추천을 하루씩 돌아가며 보내서, 같은 말이 날마다 가지 않게 합니다.
  final active = planOrder([for (final (x, p) in items) if (p.stage.active) (x, p)]);
  final todo = when == AlarmWhen.needed ? const <(Support, Progress)>[] : [for (final e in active) if (e.$2.stage != Stage.waiting || active.length == 1) e];
  final pick = active.isNotEmpty && when == AlarmWhen.needed ? null : dailyPick(r, skip: progress.keys.toSet(), alarm: true);
  final usePick = pick != null && (when == AlarmWhen.daily || pick.kind != DailyKind.fit);
  final n = todo.length + (usePick ? 1 : 0);
  if (n == 0) return null;
  final turn = dayNumber(today) % n;
  if (turn < todo.length) {
    final (x, p) = todo[turn];
    return DayMessage(today, '진행 중인 지원이 ${active.length}건 있어요', '다음 할 일: ${_isPrivate(x) ? '담아 둔 지원' : x.short} ${nextText(x, p, today)}');
  }
  return DayMessage(today, pick!.kind.title, _isPrivate(pick.item) ? _quiet[dayNumber(today) % _quiet.length] : '${pick.item.short}: ${pick.reason}');
}

/// 이름을 적지 않는 추천에 쓰는 말.
const _quiet = ['오늘 살펴볼 지원을 골라 두었어요. 앱에서 확인해 보세요.', '내 조건으로 찾은 지원을 하나 골라 두었어요.', '잠깐 시간 날 때 볼 지원을 골랐어요. 열면 바로 보여요.'];

/// 지금 할 수 있는 것부터. 결과를 기다리는 것은 할 일이 없으므로 뒤로 둡니다.
(Support, Progress) nextUp(List<(Support, Progress)> active) => active.firstWhere((e) => e.$2.stage != Stage.waiting, orElse: () => active.first);
