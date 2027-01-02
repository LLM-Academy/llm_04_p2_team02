/// 노인복지 판정 규칙. 자료는 assets/data/senior.json의 rule에 있습니다.
///
/// min 나이, minBy 구별 나이, ageSoft 나이가 안 맞아도 예외가 있음, bornBy 이 해까지 태어난 사람, gu 사는 구 제한,
/// near 그 구에 있는 시설(주소 무관), move 전입신고가 필요함, wait 살아야 하는 해, need 꼭 필요한 답,
/// soft 있으면 맞고 없어도 예외가 있는 답, any 하나만 맞으면 되는 답, bar 있으면 안 되는 답, ask 늘 물어볼 것,
/// closed 지금 모집이 끝남, months 해마다 신청을 받는 달(부터, 까지)
library;

import 'answers.dart';
import 'catalog.dart';
import 'support.dart';

class SeniorInput {
  const SeniorInput({
    required this.keyPrefix,
    required this.gu,
    required this.moved,
    this.age,
    this.home,
    this.who = '',
    this.answers = const {},
    this.veteran,
  });

  /// 지원 번호 앞에 붙이는 글자. 부모님은 c, 본인은 d
  final String keyPrefix;
  final int? age;
  final String? gu;
  final bool moved;

  /// alone, couple, child, three
  final String? home;
  final String who;

  /// pension 기초연금, low 수급·차상위, ltc 장기요양 등급, dementia 치매. 모르면 넣지 않습니다.
  final Map<String, bool> answers;

  /// war 참전, merit 보훈, none 아님, null 모름
  final String? veteran;
}

const _groups = ['돌봄', '건강', '생활비', '교통', '일·여가', '보훈'];
const seniorGroups = _groups;

const _text = {
  'pension': ('기초연금을 받고 있습니다.', '기초연금을 받고 있나요?', '기초연금을 받는 사람만 됩니다.'),
  'low': ('기초생활수급자나 차상위입니다.', '기초생활수급자나 차상위인가요?', '기초생활수급자나 차상위가 아니어도 되는 경우가 있는지 확인하세요.'),
  'ltc': ('장기요양 등급이 있습니다.', '장기요양 등급이 있나요?', '장기요양 등급이 없어도 되는 경우가 있는지 확인하세요.'),
  'dementia': ('치매 진단을 받았습니다.', '치매 진단을 받고 약을 먹고 있나요?', '치매 진단을 받은 사람만 됩니다.'),
};

Judged judgeSenior(Json s, SeniorInput u, DateTime today, {required int born}) {
  final yes = <String>[], ask = <String>[], no = <String>[];
  final known = u.answers;

  final min = (s['minBy'] as Map?)?[u.gu] as int? ?? s['min'] as int?;
  if (min != null) {
    final turning = today.year - born; // 올해 생일이 지나면 되는 나이
    if (turning - 1 >= min) {
      yes.add('만 $min세 이상입니다.');
    } else if (turning == min) {
      ask.add('올해 만 $min세 생일이 지났나요?');
    } else if (s['ageSoft'] case final String t) {
      ask.add(t);
    } else {
      no.add('만 $min세가 되지 않았습니다.');
    }
  }
  if (s['bornBy'] case final int year) {
    born <= year ? yes.add('$year년까지 태어난 사람에 들어갑니다.') : no.add('$year년까지 태어난 사람만 됩니다.');
  }

  final gu = s['gu'] as String?;
  if (gu != null && gu != u.gu) {
    no.add('$gu에 사는 사람만 됩니다.');
  } else if (s['wait'] case final int years) {
    // 산 기간은 아직 묻지 않아 확인할 것으로 둡니다. (아래 seniorSupports)
    if (!u.moved) no.add('전입한 날부터 $years년이 지나야 합니다.');
  } else if (s['move'] == 1 || gu != null) {
    u.moved ? yes.add('전입신고를 했습니다.') : ask.add('이사하고 전입신고를 한 뒤에 신청하세요.');
  }
  if (s['near'] case final String near when near != u.gu) yes.add('$near에 있는 곳입니다. 다른 구 주민도 갈 수 있습니다.');

  final have = s['have'] != null && known[s['have']] == true;
  if (have) yes.add('이미 받고 있다고 답했습니다.');
  for (final k in strings(s['need'])) {
    final (y, a, n) = _text[k]!;
    switch (known[k]) {
      case true:
        yes.add(y);
      case false:
        no.add(n);
      case null:
        ask.add(a);
    }
  }
  for (final k in strings(s['soft'])) {
    final (y, a, n) = _text[k]!;
    known[k] == true ? yes.add(y) : ask.add(known[k] == false ? n : a);
  }
  if (s['any'] case final List any) {
    if (any.any((k) => known[k] == true)) {
      yes.add('기초연금이나 기초생활수급, 차상위에 해당합니다.');
    } else if (any.every((k) => known[k] == false)) {
      no.add('기초연금, 기초생활수급, 차상위 중 하나여야 합니다.');
    } else {
      ask.add('기초연금, 기초생활수급, 차상위 중 하나에 해당하나요?');
    }
  }
  for (final k in strings(s['bar'])) {
    if (known[k] == true) {
      no.add('장기요양 등급이 있으면 받을 수 없습니다.');
    } else if (known[k] == null) {
      ask.add('장기요양 등급이 있나요? 있으면 받을 수 없습니다.');
    }
  }
  if (s['home'] case final Map homes) {
    switch (u.home == null ? '' : homes[u.home]) {
      case '':
        ask.add('누구와 함께 사나요?');
      case 1:
        yes.add('함께 사는 사람 조건이 맞습니다.');
      case final String t:
        ask.add(t);
      default:
        no.add('함께 사는 사람 조건이 맞지 않습니다.');
    }
  }
  if (s['vet'] case final String vet) {
    if (u.veteran == vet) {
      yes.add('보훈 조건에 맞습니다.');
    } else if (u.veteran == null) {
      ask.add('참전유공자나 국가보훈대상자인가요?');
    } else {
      no.add('보훈 조건에 맞지 않습니다.');
    }
  }
  if (!have) ask.addAll(strings(s['ask']));
  return (yes: yes, ask: ask, no: no);
}

List<Support> seniorSupports(Catalog catalog, SeniorInput u, DateTime today) {
  final away = u.gu == outside;
  final out = <Support>[];
  for (final s in catalog.senior) {
    final id = s['id'] as int, rule = s['rule'] as Json;
    final local = ['move', 'wait', 'gu', 'near'].any(rule.containsKey) || const [31, 32, 33, 34].contains(id);
    if (away && local) continue;

    // 부모님 나이를 모르면 65세가 넘었다고 보고, 80세·100세 지원은 나이를 확인할 것으로 둡니다.
    final min = rule['min'] as int?;
    final high = u.age == null && (min ?? 0) > 65;
    final born = today.year - (u.age ?? (high ? 101 : 66));
    var (:yes, :ask, :no) = judgeSenior(rule, u, today, born: born);
    if (no.isNotEmpty) continue;
    if (high) {
      yes = yes.where((t) => !t.startsWith('만 ')).toList();
      ask = ['만 $min세가 넘으셨나요?', ...ask];
    }
    if (rule['wait'] case final int years) ask = [...ask, '${u.gu}에 $years년 넘게 살았나요?'];

    final months = (rule['months'] as List?)?.cast<int>();
    final inSeason = months == null || (today.month >= months[0] && today.month <= months[1]);
    final facility = s['facilityGu'] as String?;
    out.add(Support(
      id: '${u.keyPrefix}$id',
      field: 'senior',
      group: s['group'],
      elsewhere: facility != null && facility != u.gu,
      who: u.who,
      name: s['name'],
      short: s['short'],
      icon: s['icon'],
      verdict: ask.isEmpty ? Verdict.ok : Verdict.check,
      tag: s['tag'] ?? '',
      pay: s['pay'] ?? '',
      get: s['get'],
      when: s['when'],
      yes: yes,
      ask: ask,
      quote: s['quote'],
      url: s['url'],
      source: s['source'] ?? '',
      open: rule['closed'] == null && inSeason,
      endsOn: months == null ? null : DateTime(today.year, months[1] + 1, 0),
      loan: Loan.of(s['loan']),
      opens: [for (final d in strings(s['opens'])) DateTime.parse(d)],
      added: s['added'] == null ? null : DateTime.parse(s['added']),
    ));
  }
  return out;
}

/// 다른 구에 있는 시설은 뒤로, 그다음은 묶음 순서.
int compareSenior(Support a, Support b) {
  final near = (a.elsewhere ? 1 : 0) - (b.elsewhere ? 1 : 0);
  return near != 0 ? near : _groups.indexOf(a.group) - _groups.indexOf(b.group);
}
