/// 부모님과 따로 사는지, 가족 수와 월 소득. 가구 소득을 보는 지원에만 씁니다.
///
/// 기준 중위소득은 해마다 바뀌므로 자료(guide.json의 median 칸)에 연도별로 둡니다.
library;

import 'dart:math';

import 'answers.dart';
import 'catalog.dart';
import 'more.dart';
import 'result.dart';
import 'util.dart';

/// 물어볼 것이 있는지. percents는 이 사람에게 남은 지원들이 보는 비율.
typedef HouseholdNeed = ({bool apart, List<int> percents});

const peopleOptions = [('1', '나 혼자'), ('2', '2명'), ('3', '3명'), ('4', '4명'), ('5', '5명'), ('6', '6명 이상')];

/// 아이돌봄서비스는 중위소득 250%까지 이용료를 지원합니다.
const careId = 'b8', carePercent = 250;

HouseholdNeed householdNeed(Result r) {
  final ids = {for (final x in r.supports) x.id};
  final mine = [for (final s in r.catalog.youth) if (ids.contains('a${s['id']}')) s];
  return (
    apart: !r.answers.has('parent') && mine.any((s) => checksIn(s).any((c) => c['q'] == apartKey)),
    percents: {for (final s in mine) if (s['med'] case final int n) n, if (ids.contains(careId)) carePercent}.toList()..sort(),
  );
}

/// 부모님과 따로 사는지. 부모님을 모신다고 골랐으면 그때 고른 답을 씁니다.
String? apartOf(Answers a) => a.has('parent')
    ? switch (a[Q.parentSame]) { 'yes' => 'no', 'no' => 'yes', _ => null }
    : a[Q.apart];

/// 그해의 기준 중위소득(1인부터). 아직 없으면 가장 최근 것.
List<int> medianFor(Catalog catalog, DateTime today) {
  final years = catalog.median.keys.where((y) => y <= today.year).toList()..sort();
  return years.isEmpty ? const [] : catalog.median[years.last]!;
}

/// 1만 원 아래는 버린 기준 금액.
int _limit(List<int> median, int people, int percent) => median[min(people, median.length) - 1] * percent ~/ 100 ~/ 10000 * 10000;

String _man(int won) => '${comma(won ~/ 10000)}만 원';

/// 월 소득을 고르는 칸. 남은 지원들이 보는 비율에서 나눕니다. 값은 "1280000:1530000"처럼 적습니다.
List<(String, String)> incomeBands(List<int> median, int people, List<int> percents) {
  if (median.isEmpty || percents.isEmpty) return const [];
  final cuts = {for (final p in percents) _limit(median, people, p)}.toList()..sort();
  return [
    for (final (i, c) in cuts.indexed) ('${i == 0 ? '' : cuts[i - 1]}:$c', '${_man(c)} 이하'),
    ('${cuts.last}:', '${_man(cuts.last)} 넘음'),
    (moreUnknown, '모름'),
  ];
}

/// 고른 칸을 내 조건에 적는 글. 예: 월 384만 원 이하
String? incomeText(String? band) {
  if (band == null || band == moreUnknown) return null;
  final [from, to] = band.split(':');
  return to.isEmpty ? '월 ${_man(int.parse(from))} 넘음' : '월 ${_man(int.parse(to))} 이하';
}

/// 가구 소득이 중위소득의 몇 % 안인지. 모르면 null.
bool? incomeWithin(Answers a, List<int> median, int percent) {
  final people = int.tryParse(a[Q.people] ?? ''), band = a[Q.monthly];
  if (people == null || band == null || band == moreUnknown || median.isEmpty) return null;
  final [from, to] = band.split(':');
  final limit = _limit(median, people, percent);
  if (to.isNotEmpty && int.parse(to) <= limit) return true;
  // 6명 이상은 가족이 더 많으면 기준도 올라가므로 넘는다고 하지 않습니다.
  if (from.isNotEmpty && int.parse(from) >= limit && people < 6) return false;
  return null;
}
