/// 공공데이터 혜택을 내 답과 견줍니다. 이 기기에서만 보고, 고른 답은 보내지 않습니다.
library;

import 'answers.dart';
import 'benefits.dart';
import 'util.dart';

/// 혜택 하나와, 내 답 가운데 맞은 조건.
typedef BenefitMatch = ({Benefit item, List<String> matched});

const _whoNames = {'work': '직장인', 'self': '소상공인', 'seek': '구직 중', 'student': '학생', 'kid': '아이', 'preg': '임신', 'parent': '부모님', 'multi': '다문화 가족'};

/// 내 답과 어긋나지 않는 혜택만. 맞은 조건이 많은 것, 광주 것이 앞에 옵니다. 자격이 된다는 뜻은 아닙니다.
List<BenefitMatch> matchBenefits(List<Benefit> all, Answers a, DateTime today) {
  final mine = {?a.jobNow, ...a.family}, age = a.age!;
  final out = <BenefitMatch>[];
  for (final b in all) {
    if (b.until != null && daysBetween(b.until!, today) > 0) continue;
    if (b.special.isNotEmpty || b.gu != null && b.gu != a.gu) continue;
    if (age < (b.minAge ?? 0) || age > (b.maxAge ?? 200)) continue;
    if (b.sex != null && const ['f', 'm'].contains(a[Q.sex]) && b.sex != a[Q.sex]) continue;
    final both = [for (final MapEntry(:key, :value) in _whoNames.entries) if (b.who.contains(key) && mine.contains(key)) value];
    if (b.who.isNotEmpty && both.isEmpty) continue;
    out.add((
      item: b,
      matched: [
        if (b.gu != null) b.gu! else if (b.local) '광주',
        if ((b.maxAge ?? 200) < 50) '나이', // "만 19세 이상"처럼 어른이면 누구나인 것은 맞은 조건으로 치지 않음
        if (b.sex != null && b.sex == a[Q.sex]) '성별',
        ...both,
      ],
    ));
  }
  int score(BenefitMatch m) => m.matched.length * 2 + (m.item.local ? 1 : 0);
  return stableSorted(out, (x, y) => score(y) - score(x));
}
