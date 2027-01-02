/// 청년·정착 지원의 판정 규칙. AI가 아니라 정해진 규칙입니다.
/// 규칙은 팀 시연 화면(홍경석 v0.1)과 조건 고르기 시안(박홍)을 옮긴 것입니다.
library;

import 'catalog.dart';
import 'more.dart';
import 'support.dart';
import 'util.dart';

class YouthInput {
  const YouthInput({
    required this.age,
    required this.gu,
    required this.job,
    this.stage,
    this.here = false,
    this.workGu,
    this.company,
    this.income,
    this.rent,
    this.house,
  });

  final int age;
  final String gu;

  /// work, self, seek, student, rest
  final String job;

  /// 이사 단계 0~3. 이사와 상관없으면 null.
  final int? stage;

  /// 이미 광주에 사는지.
  final bool here;
  final String? workGu, company, income, rent, house;
}

const _jobText = {'work': '회사에 다니는 사람', 'seek': '일자리를 찾는 사람', 'student': '학생', 'self': '자영업자·프리랜서'};

Judged judgeYouth(Json s, YouthInput u, {required String job, required bool moved}) {
  final yes = <String>[], ask = <String>[], no = <String>[];

  // 범위로 받은 값(예: 3600-5000)이 상한 안인지 비교
  void under(String range, int max, String okText, String askText, String noText) {
    final [lo, hi] = range.split('-').map(int.parse).toList();
    if (hi <= max) {
      yes.add(okText);
    } else if (lo >= max) {
      no.add(noText);
    } else {
      ask.add(askText);
    }
  }

  if (s['never'] case final String never) no.add(never);

  if (s['age'] case final List range) {
    final a = range[0] as int, b = range[1] as int, r = '$a~$b세';
    if (u.age >= a && u.age <= b) {
      if (s['age39'] == 1 && u.age == 39) {
        ask.add('만 39세도 되는지 공고에서 확인하세요.');
      } else if (s['age19'] == 1 && u.age == 19) {
        ask.add('공고에 적힌 출생일 범위에 들어가는지 확인하세요.');
      } else {
        yes.add('나이가 $r에 들어갑니다.');
      }
    } else if (s['ageAsk'] case [final int to, final String t] when u.age > b && u.age <= to) {
      ask.add(t); // 특별한 경우에만 나이를 늘려 주는 지원
    } else if (s['military'] == 1 && u.age > b && u.age <= b + 6) {
      ask.add('$r 대상이지만 군 복무 기간(최대 6년)을 빼 줍니다. 해당하나요?');
    } else if (s['age18'] == 1 && u.age == 18) {
      ask.add('18세는 고교 졸업생이면 가능합니다. 해당하나요?');
    } else {
      no.add('나이가 $r에 들어가지 않습니다.');
    }
  }

  final gu = s['gu'] as String?;
  final place = gu ?? (s['live'] == 1 ? '광주' : null);
  if (gu != null && gu != u.gu) {
    if (s['guAsk'] case final String t) {
      ask.add(t);
    } else {
      no.add('$gu에 사는 사람만 받을 수 있습니다.');
    }
  } else if (place != null) {
    if (moved) {
      yes.add('$place에 살고 있습니다.');
    } else {
      ask.add(s['beforeAsk'] as String? ?? '$place로 이사하고 전입신고를 한 뒤 신청할 수 있는지 확인하세요.');
    }
  }

  if (s['job'] case final List jobs) {
    if (jobs.contains(job)) {
      yes.add('${_jobText[job]}이 받을 수 있습니다.');
    } else if (strings(s['jobAsk']).contains(job)) {
      ask.add('학생도 받을 수 있는지 공고에서 확인하세요.');
    } else {
      no.add('${jobs.map((j) => _jobText[j]).join(', ')}만 받을 수 있습니다.');
    }
  }
  final company = u.company ?? 'unknown';
  if (s['sme'] == 1 && job == 'work') {
    switch (company) {
      case 'sme':
        yes.add('중소기업에 다닙니다.');
      case 'big':
        no.add('중소기업에 다니는 사람만 받을 수 있습니다.');
      default:
        ask.add('회사가 중소기업인가요?');
    }
  }
  if (job == 'work') {
    if ((s['askCompany'] as Map?)?[company] case final String t) ask.add(t);
  }
  if ((s['askJob'] as Map?)?[job] case final String t) ask.add(t);
  if (s['askOver'] case [final int age, final String t] when u.age > age) ask.add(t);

  // 소득이 없는 구직자·학생은 본인 소득 상한을 따지지 않음
  if (s['income'] case final int max when job == 'work' || job == 'self') {
    final m = '${comma(max)}만 원';
    under(u.income ?? '0-99999', max, '연소득이 $m 이하입니다.', '연소득이 $m 이하인가요?', '연소득이 $m을 넘습니다.');
  }
  // 가구 중위소득은 먼저 확인할 것으로 두고, 답이 있으면 youthSupports에서 고칩니다.
  if (s['med'] case final int max) {
    under('0-999', max, '가구 소득이 중위소득 $max% 이하입니다.', _medianAsk(max), '가구 소득이 중위소득 $max%를 넘습니다.');
  }
  if (s['noHouse'] == 1) (u.house ?? 'no') == 'no' ? yes.add('무주택자입니다.') : no.add('집이 없는 사람만 받을 수 있습니다.');
  final rent = u.rent ?? 'unknown';
  if ((s['rentNo'] as Map?)?[rent] case final String t) no.add(t);
  if ((s['rentAsk'] as Map?)?[rent] case final String t) ask.add(t);
  ask.addAll(strings(s['ask']));

  return (yes: yes, ask: ask, no: no);
}

String _medianAsk(int max) => '가구 소득이 중위소득 $max% 이하인가요?';

/// 마지막으로 이용할 수 있는 날. 정해진 요일에만 하는 지원(weekday, 월요일이 1)은 사업이 끝나는 날까지의 마지막 그 요일입니다.
DateTime? lastDayOf(Json s) {
  if (s['end'] == null) return null;
  final end = DateTime.parse(s['end']);
  return s['weekday'] == null ? end : addDays(end, -((end.weekday - (s['weekday'] as int)) % 7));
}

/// 지금 신청을 받는지. 사업이 끝나는 날이 지나면 저절로 닫힙니다. 시간이 정해진 지원은 마지막 날 그 시간이 지나면 닫힙니다.
bool isYouthOpen(Json s, DateTime now) {
  if (lastDayOf(s) case final DateTime last) {
    final left = daysBetween(now, last), until = RegExp(r'~(\d+)시').firstMatch('${s['hours']}')?.group(1);
    if (left < 0 || left == 0 && until != null && now.hour >= int.parse(until)) return false;
  }
  return s['state'] == 'open' || s['state'] == 'always';
}

/// [more]는 "몇 가지 더"의 답과 부모님과 따로 사는지. [within]은 가구 소득이 중위소득의 몇 % 안인지(모르면 null).
List<Support> youthSupports(Catalog catalog, YouthInput u, DateTime now, {MoreAnswers more = const {}, bool? Function(int percent)? within}) {
  final job = u.job == 'rest' ? 'seek' : u.job;
  final out = <Support>[];
  for (final s in catalog.youth) {
    final id = s['id'] as int;
    // 이미 광주에 살면 구를 옮겨도 광주 거주는 맞음
    final moved = (u.here && s['live'] == 1 && s['gu'] == null) || (u.stage ?? 3) != 0;
    var (:yes, :ask, :no) = judgeYouth(s, u, job: job, moved: moved);
    if (no.isNotEmpty) continue;
    if (id == 11 && u.gu != '북구' && u.workGu != null) {
      // 11번은 북구에 살거나 북구에서 일해야 함
      if (u.workGu != '북구') continue;
      yes = [...yes, '북구에서 일합니다.'];
      ask = ask.where((t) => t != s['guAsk']).toList();
    }
    if (u.job == 'rest' && s['job'] != null) {
      yes = yes.where((t) => !t.startsWith('일자리를 찾는 사람')).toList();
      ask = [...ask, '일자리를 찾고 있나요?'];
    }
    if (u.house == null && yes.contains('무주택자입니다.')) {
      // 묻지 않은 것은 맞다고 하지 않음
      yes = yes.where((t) => t != '무주택자입니다.').toList();
      ask = [...ask, '내 이름으로 된 집이 없나요?'];
    }
    final added = applyMore(s, more, yes: yes, ask: ask);
    yes = added.yes;
    ask = added.ask;
    var hard = added.hard;
    if (s['med'] case final int max) {
      final question = _medianAsk(max);
      switch (within?.call(max)) {
        case true:
          yes = [...yes, '가구 소득이 중위소득 $max% 이하로 보입니다.'];
          ask = ask.where((t) => t != question).toList();
        case false when s['medSoft'] == 1: // 재산이나 공제까지 셈하는 지원
          ask = [for (final t in ask) t == question ? '가구 소득이 중위소득 $max%를 넘어 보입니다. 공고의 계산법으로는 다를 수 있으니 확인하세요.' : t];
        case false:
          if (hard.isEmpty) hard = '가구 소득이 중위소득 $max%를 넘어 보여요.';
        case null:
      }
    }
    out.add(Support(
      id: 'a$id',
      hard: hard,
      unclear: s['state'] == 'ask',
      field: s['field'],
      name: s['name'],
      short: s['short'],
      icon: s['icon'],
      verdict: ask.isEmpty ? Verdict.ok : Verdict.check,
      get: s['get'],
      when: s['when'],
      yes: yes,
      ask: ask,
      quote: s['quote'] ?? '',
      url: s['url'],
      source: s['level'] ?? '',
      tag: s['tag'] ?? '',
      fund: s['fund'] ?? '',
      open: isYouthOpen(s, now),
      endsOn: lastDayOf(s),
      hours: s['hours'] ?? '',
      loan: Loan.of(s['loan']),
      opens: [for (final d in strings(s['opens'])) DateTime.parse(d)],
      added: s['added'] == null ? null : DateTime.parse(s['added']),
      conflict: s['conflict'] == null ? '' : 'a${s['conflict']}',
    ));
  }
  return out;
}
