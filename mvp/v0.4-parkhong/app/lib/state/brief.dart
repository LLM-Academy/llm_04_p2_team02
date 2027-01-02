import '../domain/answers.dart';
import '../domain/daily.dart';
import '../domain/progress.dart';
import '../domain/support.dart';
import '../domain/util.dart';
import 'app_state.dart';

/// 타일에 보여줄 핵심. 분야마다 두 가지만 고릅니다.
class Brief {
  const Brief(this.label, {this.value = '', this.split = const [], this.marks = const [], this.say = ''});

  /// 작은 글과 큰 글.
  final String label, value;

  /// 노인복지의 무료 / 건강보험처럼 나눈 묶음.
  final List<(String, List<Support>)> split;

  /// 하나씩 마쳤는지와 그 설명. 예: 4개 중 1개 했어요
  final List<bool> marks;
  final String say;
}

/// 가장 큰 타일. 진행 중인 것이 있으면 내 계획, 없으면 오늘의 추천. 보여줄 것이 없으면 null.
String? topTile(AppState state) => state.active.isNotEmpty || state.questions.isNotEmpty ? 'plan' : state.todayPick != null ? 'today' : null;

/// "내 계획" 타일: 오늘 확인할 것이 있으면 그것부터, 없으면 다음에 할 일.
Brief _planBrief(AppState state) {
  final active = state.active, got = state.received.length, today = state.result!.today;
  final marks = [for (var i = 0; i < got; i++) true, for (var i = 0; i < active.length; i++) false];
  final say = got > 0 ? '${marks.length}건 중 $got건 받았어요' : '${active.length}건 진행 중이에요';
  if (state.questions case [(final x, _), ...] && final list) {
    return Brief('오늘 확인할 것 ${list.length}건', value: '${x.short} ${_ask(state.questionFor(x)!, x, today)}', marks: marks, say: say);
  }
  final (x, p) = nextUp(active);
  return Brief(['다음 할 일', dDay(dueOf(x, p), today)].where((t) => t.isNotEmpty).join(' · '), value: '${x.short} ${nextText(x, p, today)}', marks: marks, say: say);
}

String _ask(CheckKind kind, Support x, DateTime today) => switch (kind) {
      CheckKind.start => '살펴보셨나요?',
      CheckKind.finish || CheckKind.missed => '신청하셨나요?',
      CheckKind.endsSoon => switch (daysBetween(today, x.endsOn!)) { <= 1 => x.endsText(today), final n => '$n일 남았어요' },
      CheckKind.result => '결과를 확인해 보세요',
      CheckKind.contract => '서류를 챙기셨나요?',
      CheckKind.reopen => '새 공고를 확인해 보세요',
    };

Brief _todayBrief(AppState state) {
  final pick = state.todayPick!, x = pick.item;
  final due = pick.kind == DailyKind.ending ? dDay(x.endsOn, state.result!.today) : '';
  return Brief([pick.kind.label, due].where((t) => t.isNotEmpty).join(' · '), value: x.short, say: pick.reason);
}

Brief briefOf(AppState state, String field) {
  if (field == 'plan') return _planBrief(state);
  if (field == 'today') return _todayBrief(state);
  final r = state.result!, todos = r.todosOf(field), list = r.inField(field), why = r.whyOf(field);
  if (todos.isNotEmpty) {
    final done = [for (var i = 0; i < todos.length; i++) state.isDone(i)], left = done.indexOf(false);
    return Brief('지금 할 일',
        value: left < 0 ? '이번 단계 할 일을 모두 마쳤어요' : todos[left], marks: done, say: '${todos.length}개 중 ${done.where((d) => d).length}개 했어요');
  }
  if (field == 'culture') return Brief(why, value: '볼 수 있는 행사 ${list.length}개');
  if (list.length == 1) return Brief(why, value: list.single.name);

  if (field == 'senior') {
    final split = [
      for (final k in const ['무료', '건강보험'])
        if ([for (final x in list) if (x.pay == k) x] case final items when items.isNotEmpty) (k, items),
    ];
    if (split.isNotEmpty) return Brief(r.who.isEmpty ? '알아볼 지원' : '${kinObject(r.who)} 위해 알아볼 지원', split: split);
  }
  if (field == 'extra') {
    final groups = {for (final x in list) x.group};
    if (groups.length == 1) return Brief(why, value: '${groups.single} ${list.length}건');
    final value = '${groups.first} 등 ${groups.length}가지 상황';
    return groups.length > 2 ? Brief(why, value: value) : Brief(why, value: value, split: [for (final g in groups) (g, [for (final x in list) if (x.group == g) x])]);
  }
  final ok = list.where((x) => x.verdict == Verdict.ok);
  final month = ok.fold<int>(0, (n, x) => n + x.month), fund = ok.where((x) => x.fund.isNotEmpty).firstOrNull;
  // 확정하는 말로 읽히지 않게 "받을 수 있는" 대신 "알아볼"이라고 적습니다.
  final (label, value) = switch (field) {
    'family' when month > 0 => ('알아볼 수당', '월 최대 ${won(month)}'),
    'job' when fund != null => ('알아볼 훈련비', fund.fund),
    _ => (why, '살펴볼 지원 ${list.length}건'),
  };
  final got = [for (final x in list) state.isGot(x)]..sort((a, b) => (b ? 1 : 0) - (a ? 1 : 0));
  return Brief(label, value: value, marks: got, say: '${list.length}건 중 ${got.where((g) => g).length}건 받았어요');
}
