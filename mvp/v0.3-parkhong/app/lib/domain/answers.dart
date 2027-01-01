/// 조건 고르기에서 고른 답. 이름과 연락처는 받지 않고, 이용자의 기기에만 저장합니다.
library;

import 'catalog.dart';
import 'util.dart';

const outside = '광주 밖';
const guNames = ['북구', '광산구', '서구', '동구', '남구'];

/// 하나만 고르는 질문의 이름. [Answers.pick]의 열쇠로 씁니다.
abstract final class Q {
  static const sex = 'sex'; // f, m, na
  static const live = 'live'; // yes, no
  static const since = 'since'; // no 계속 살고 있음(고르지 않아도 같음), 0 곧 이사, 1 2주 안, 2 한 달 안, 3 3개월 안에 이사함
  static const when = 'when'; // m1, m3, later, unk
  static const gu = 'gu';
  static const job = 'job'; // work, self, none
  static const now = 'now'; // seek, student, rest
  static const workSame = 'workSame', workGu = 'workGu', shopSame = 'shopSame', shopGu = 'shopGu';
  static const parentSame = 'parentSame', parentGu = 'parentGu';
  static const who = 'who', parentHome = 'parentHome'; // alone, couple
  static const nth = 'nth'; // 1, 2, 3
  static const lived = 'lived'; // lt6, ge6
  static const weeks = 'weeks'; // lt16, ge16
  static const company = 'company', income = 'income';
  static const staff = 'staff', sales = 'sales', insurance = 'insurance';
  static const rent = 'rent', house = 'house';
  static const apart = 'apart'; // yes 부모님과 따로 삶, no 함께 삶
  static const people = 'people', monthly = 'monthly'; // 1~6(6명 이상), "1280000:1530000"
}

class Answers {
  Answers({this.age, this.parentAge, this.noFamily = false, this.kidYear, this.kidMonth, Map<String, String>? pick, List<String>? family, Set<String>? extra, List<String>? priority})
      : pick = {...?pick},
        family = [...?family],
        extra = {...?extra},
        priority = [...?priority];

  int? age, parentAge, kidYear, kidMonth;
  final Map<String, String> pick;

  /// 고른 가족: parent, kid, preg, wed(예비 부부), multi(다문화 가족)
  List<String> family;

  /// "더 찾아볼 혜택이 있어요?"에서 고른 묶음. 장애나 전세사기처럼 민감한 것이 있어 저장하지 않습니다. ([toJson]에 없음)
  final Set<String> extra;

  /// "해당하는 가족이 없어요"를 골랐는지.
  bool noFamily;

  /// 더 크게 보고 싶다고 고른 분야.
  List<String> priority;

  /// 다문화 가족인지는 장애나 전세사기처럼 민감할 수 있어 저장하지 않습니다.
  Json toJson() => {
        'age': age, 'parentAge': parentAge, 'kidYear': kidYear, 'kidMonth': kidMonth, //
        'family': [for (final k in family) if (k != 'multi') k], 'noFamily': noFamily || family.isNotEmpty && family.every((k) => k == 'multi'), 'priority': priority, 'pick': pick, //
      };

  static Answers fromJson(Json j) => Answers(
        age: j['age'],
        parentAge: j['parentAge'],
        kidYear: j['kidYear'],
        kidMonth: j['kidMonth'],
        family: strings(j['family']),
        noFamily: j['noFamily'],
        priority: strings(j['priority']),
        pick: (j['pick'] as Map).cast(),
      );

  String? operator [](String key) => pick[key];
  void operator []=(String key, String? value) => value == null ? pick.remove(key) : pick[key] = value;

  Answers copy() => Answers(
      age: age, parentAge: parentAge, noFamily: noFamily, kidYear: kidYear, kidMonth: kidMonth, pick: pick, family: family, extra: extra, priority: priority);

  String? get gu => pick[Q.gu];
  bool has(String who) => family.contains(who);
  bool get kidKnown => kidYear != null && kidMonth != null;

  /// 이사 단계. 0 이사 전, 1 이사 직후, 2 첫 달, 3 3개월 안. 이사와 상관없으면 null.
  int? get stage {
    if (pick[Q.live] == 'no') return 0;
    if (pick[Q.live] == 'yes') return int.tryParse(pick[Q.since] ?? '');
    return null;
  }

  /// work, self, seek, student, rest
  String? get jobNow => pick[Q.job] == 'none' ? pick[Q.now] : pick[Q.job];

  String? get workplace => switch (pick[Q.job]) {
        'work' => pick[Q.workSame] == 'yes' ? gu : pick[Q.workGu],
        'self' => pick[Q.shopSame] == 'yes' ? gu : pick[Q.shopGu],
        _ => null,
      };

  void toggleFamily(String who, bool on) {
    family = [for (final k in const ['parent', 'kid', 'preg', 'wed', 'multi']) if (k == who ? on : has(k)) k];
    if (family.isNotEmpty) noFamily = false;
    if (has('wed')) extra.remove('marry'); // 예비 부부와 "결혼했어요"는 함께 고르지 않음
  }

  void setNoFamily(bool on) {
    noFamily = on;
    if (on) family = [];
  }

  void choose(String key, String value) {
    pick[key] = value;
    // 사는 구와 같은 구가 되면 직장이나 가게가 있는 곳을 다시 고르게 합니다.
    if (key == Q.gu) {
      for (final k in const [Q.workGu, Q.shopGu]) {
        if (pick[k] == value) pick.remove(k);
      }
    }
    // 가족 수에 따라 소득 칸이 달라지므로 다시 고르게 합니다.
    if (key == Q.people) pick.remove(Q.monthly);
    // 두 분을 모시면 "혼자 사세요"는 맞지 않습니다.
    if (key == Q.who && value == '두 분' && pick[Q.parentHome] == 'alone') pick.remove(Q.parentHome);
  }
}

/// 메인화면 위쪽의 짧은 소개. 예: 39세 · 북구 · 구직 중 · 72세 어머니
List<String> tagsOf(Answers a) => [
      '${a.age}세',
      ?a.gu,
      switch (a[Q.job]) { 'none' => nowNames[a[Q.now]] ?? '', 'work' => '직장인', _ => '소상공인' },
      if (a.has('kid')) '아이',
      if (a.has('preg')) '임신',
      if (a.has('wed')) '예비 부부',
      if (a.has('parent')) [if (a.parentAge != null) '${a.parentAge}세', a[Q.who] == '두 분' ? '부모님' : a[Q.who] ?? '부모님'].join(' '),
    ].where((t) => t.isNotEmpty).toList();

const nowNames = {'seek': '구직 중', 'student': '학생', 'rest': '쉬는 중'};
const stageNames = ['이사 전', '이사 직후', '첫 달', '3개월 안'];

/// 발표와 확인에 쓰는 예시 인물. 모두 가상 인물입니다.
final examples = <(String, Answers Function())>[
  (
    '지수, 27세 직장인, 혼자 이사',
    () => Answers(age: 27, noFamily: true, pick: {
          Q.sex: 'na', Q.live: 'no', Q.when: 'm1', Q.gu: '북구', Q.job: 'work', Q.workSame: 'yes', //
          Q.company: 'sme', Q.income: '0-3600', Q.rent: '월세', Q.house: 'no',
        })
  ),
  (
    '유진, 35세 사장님, 아이 1명',
    () => Answers(age: 35, kidYear: 2026, kidMonth: 3, family: ['kid'], pick: {
          Q.sex: 'na', Q.live: 'yes', Q.gu: '북구', Q.job: 'self', Q.shopSame: 'yes', Q.nth: '1', Q.lived: 'ge6', //
          Q.staff: 'none', Q.sales: 'under', Q.insurance: 'unknown',
        })
  ),
  (
    '현우, 39세 구직 중, 어머니 부양',
    () => Answers(age: 39, parentAge: 72, family: ['parent'], pick: {
          Q.sex: 'na', Q.live: 'yes', Q.gu: '북구', Q.job: 'none', Q.now: 'seek', Q.parentSame: 'yes', Q.who: '어머니', //
        })
  ),
];

/// "어머니를", "부모님을"
String kinObject(String who) => josa(who.isEmpty ? '부모님' : who, '을', '를');
