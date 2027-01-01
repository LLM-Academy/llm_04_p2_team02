/// "더 찾아볼 혜택이 있어요?"에서 고른 묶음. 팀 표의 줄을 그대로 보여주고, 대상인지는 가리지 않습니다.
///
/// 결혼한 지 몇 년인지, 소득이 얼마인지는 묻지 않으므로 모두 "확인이 필요해요"로 둡니다. 이미 아는 것(사는 구, 나이)과 어긋나는 것만 뺍니다.
library;

import 'answers.dart';
import 'catalog.dart';
import 'support.dart';
import 'util.dart';

/// 고르는 말, 결과에 적는 묶음 이름, 그림. 이 차례로 보여줍니다.
const extraGroups = <String, ({String ask, String name, String icon})>{
  'marry': (ask: '결혼했어요', name: '결혼·신혼', icon: 'ring'),
  'multi': (ask: '', name: '다문화 가족', icon: 'people'), // 가족 화면에서 고름
  'school': (ask: '대학생이에요', name: '학자금·교육', icon: 'cap'),
  'army': (ask: '군대에 가요 · 다녀왔어요', name: '군 복무', icon: 'flag'),
  'caring': (ask: '아픈 가족을 돌봐요', name: '가족돌봄 청년', icon: 'care'),
  'disability': (ask: '장애가 있어요', name: '장애', icon: 'wheel'),
  'fraud': (ask: '전세사기를 당했어요', name: '전세사기·보증금', icon: 'home'),
  'mind': (ask: '몸이나 마음이 힘들어요', name: '건강·마음건강', icon: 'health'),
  'startup': (ask: '창업하고 싶어요', name: '창업', icon: 'rocket'),
  'farm': (ask: '농사를 지어요', name: '농어촌', icon: 'leaf'),
};

/// "더 고르기"에 보일 칸. 가족 화면에서 고르는 것은 빼서 같은 것을 두 번 묻지 않습니다.
List<String> extraChoices(Answers a) => [for (final MapEntry(:key, :value) in extraGroups.entries) if (value.ask.isNotEmpty && !(key == 'marry' && a.has('wed'))) key];

/// "더 고르기"와 가족 화면에서 고른 묶음.
Set<String> groupsOf(Answers a) => {...a.extra, if (a.has('wed')) 'marry', if (a.has('multi')) 'multi'};

/// 고른 묶음의 혜택. [keep]은 이미 내 계획에 담은 것의 번호로, 묶음을 고르지 않았어도 남깁니다.
/// (고른 값은 저장하지 않으므로, 앱을 껐다 켜면 담은 것만 남습니다)
List<Support> extraSupports(Catalog catalog, Answers a, DateTime today, {Set<String> keep = const {}}) {
  final out = <Support>[], groups = groupsOf(a);
  for (final group in extraGroups.keys) {
    for (final s in catalog.extra) {
      final id = 'x${s['id']}';
      if (s['group'] != group || !groups.contains(group) && !keep.contains(id)) continue;
      if (s['gu'] != null && s['gu'] != a.gu && !keep.contains(id)) continue;
      final min = s['min'] as int?, max = s['max'] as int?, age = a.age!;
      if ((age < (min ?? 0) || age > (max ?? 200)) && !keep.contains(id)) continue;
      final (:open, :soon, :end) = extraState(s, today);
      out.add(Support(
        id: id,
        field: 'extra',
        group: extraGroups[group]!.name,
        name: s['name'],
        short: s['short'],
        icon: s['icon'],
        verdict: Verdict.check,
        get: s['get'],
        when: s['when'],
        url: s['url'],
        quote: s['quote'] ?? '',
        source: s['level'] ?? '',
        yes: [
          if (s['gu'] != null && s['gu'] == a.gu) '${s['gu']}에서 하는 혜택입니다.',
          if ((min != null || max != null) && age >= (min ?? 0) && age <= (max ?? 200)) '나이가 ${_ages(min, max)}에 들어갑니다.',
        ],
        ask: strings(s['ask']).isEmpty ? const ['공식 안내에서 대상과 조건을 확인하세요.'] : strings(s['ask']),
        open: open,
        soon: soon,
        endsOn: end,
        opens: [for (final d in strings(s['opens'])) DateTime.parse(d)],
        loan: Loan.of(s['loan']),
        conflict: s['conflict'] == null ? '' : 'x${s['conflict']}',
        note: _checked(DateTime.tryParse('${s['on']}'), s['read']),
      ));
    }
  }
  // 지금 신청하는 것을 앞에, 아직 열리지 않은 것을 뒤에
  return stableSorted(out, (x, y) => (x.open ? 0 : 1) - (y.open ? 0 : 1));
}

/// 팀원이 언제 조사했고, 공고를 직접 열어 봤는지.
String _checked(DateTime? on, String? read) {
  final day = on == null ? '' : '${on.month}월 ${on.day}일에 ';
  return switch (read) {
    'all' => '$day공고나 공식 발표를 확인한 내용이에요.',
    'part' => '$day일부만 공고나 공식 발표로 확인한 내용이에요.',
    _ => '$day조사한 내용이고, 공고는 아직 직접 열어 보지 않았어요.',
  };
}

String _ages(int? min, int? max) => min == null ? '$max세 이하' : max == null ? '$min세 이상' : '$min~$max세';

/// 오늘 신청을 받는지, 앞으로 열리는지, 언제 끝나는지. 접수 기간이 적혀 있으면 날짜에 맞춰 저절로 바뀝니다.
({bool open, bool soon, DateTime? end}) extraState(Json s, DateTime today) {
  final windows = [
    for (final w in (s['windows'] as List? ?? const []).cast<List>()) (from: w[0] == null ? null : DateTime.parse(w[0]), to: w[1] == null ? null : DateTime.parse(w[1])),
  ];
  if (windows.isEmpty) return (open: s['state'] == 'open', soon: s['state'] == 'soon', end: null);
  for (final (:from, :to) in windows) {
    if ((from == null || !today.isBefore(from)) && (to == null || !today.isAfter(to))) return (open: true, soon: false, end: to);
  }
  return (open: false, soon: windows.any((w) => w.from != null && today.isBefore(w.from!)), end: null);
}
