/// 조건 고르기의 차례. 어떤 화면이 나오고, 무엇을 꼭 답해야 하는지 정합니다.
library;

import 'answers.dart';
import 'extra_rules.dart';
import 'household.dart';
import 'result.dart';
import 'util.dart';

enum SetupStep { start, me, sex, live, gu, job, family, extra, priority, work, shop, house, parent, household }

/// 차례로 나오는 화면. 나머지(work, shop, house, parent)는 "내 조건"에서만 엽니다.
/// household는 가구 소득이나 부모님과 따로 사는지를 보는 지원이 남은 사람에게만 family 다음에 나옵니다.
const flowSteps = [SetupStep.start, SetupStep.me, SetupStep.sex, SetupStep.live, SetupStep.gu, SetupStep.job, SetupStep.family, SetupStep.extra, SetupStep.priority];

/// 위쪽 막대의 여섯 칸.
const segments = ['나', '사는 곳', '하는 일', '가족', '더 고르기', '추천 순서'];

const incomeOptions = [('0-3600', '3,600만 원 이하'), ('3600-5000', '5,000만 원 이하'), ('5000-7500', '7,500만 원 이하'), ('7500-99999', '7,500만 원 넘음'), ('0-99999', '모름')];

const questionNames = {
  'age': '나이', Q.sex: '성별', Q.live: '광주에 사는지', Q.when: '이사하는 때', Q.gu: '구', Q.job: '하는 일', Q.now: '지금 상황', //
  Q.workSame: '직장 위치', Q.workGu: '직장이 있는 곳', Q.shopSame: '가게 위치', Q.shopGu: '가게가 있는 곳', 'family': '가족', //
  Q.parentSame: '부모님이 사는 곳', Q.parentGu: '부모님이 사는 곳', 'kid': '막내가 태어난 달', Q.nth: '몇째 아이인지', Q.lived: '산 기간', Q.weeks: '임신 주수', //
};

const _since = ['곧 이사', '2주 안에 이사', '한 달 안에 이사', '3개월 안에 이사'];
const _when = {'m1': '한 달 안', 'm3': '3개월 안', 'later': '3개월 뒤', 'unk': '때는 아직 모름'};

extension SetupStepInfo on SetupStep {
  /// 위쪽 막대에서 몇 번째 칸인지.
  int? get segment => switch (this) {
        SetupStep.me || SetupStep.sex => 0,
        SetupStep.live || SetupStep.gu => 1,
        SetupStep.job => 2,
        SetupStep.family || SetupStep.household => 3,
        SetupStep.extra => 4,
        SetupStep.priority => 5,
        _ => null,
      };

  String get label => switch (this) {
        SetupStep.start => '시작',
        SetupStep.me => '나이',
        SetupStep.sex => '성별',
        SetupStep.live => '광주 거주',
        SetupStep.gu => '구',
        SetupStep.job => '하는 일',
        SetupStep.family => '가족',
        SetupStep.extra => '더 고르기',
        SetupStep.priority => '추천 순서',
        SetupStep.work => '회사',
        SetupStep.shop => '가게',
        SetupStep.house => '집',
        SetupStep.parent => '부모님',
        SetupStep.household => '사는 가족',
      };

  String title(Answers a) => switch (this) {
        SetupStep.start => '내 상황을 고르면\n받을 수 있는 지원을\n모아 보여드려요',
        SetupStep.me => '나이를\n알려 주세요',
        SetupStep.sex => '성별을\n알려 주세요',
        SetupStep.live => '지금 광주에 살고 있나요?',
        SetupStep.gu => a.stage == 0 ? '어느 구로\n이사하나요?' : '어느 구에\n살고 있나요?',
        SetupStep.job => '지금 하는 일은\n무엇인가요?',
        SetupStep.family => '함께 챙길\n가족이 있나요?',
        SetupStep.extra => '더 찾아볼\n혜택이 있어요?',
        SetupStep.priority => '이 순서로\n보여드릴게요',
        SetupStep.work => '다니는 회사를\n알려 주세요',
        SetupStep.shop => '가게에 대해\n알려 주세요',
        SetupStep.house => a.stage == 0 ? '어떤 집을\n찾고 있나요?' : '지금 집은\n어떤 계약인가요?',
        SetupStep.parent => '부모님에 대해\n더 알려 주세요',
        SetupStep.household => '함께 사는 가족을\n알려 주세요',
      };

  String get subtitle => switch (this) {
        SetupStep.start => '가입하지 않아도 돼요.\n이름과 연락처는 묻지 않아요.',
        SetupStep.me => '지원마다 나이 기준이 달라요.',
        SetupStep.sex => '임신과 출산 지원을 물을 때 말을 맞추는 데만 써요.',
        SetupStep.live => '이사하기 전에도 미리 볼 수 있어요.',
        SetupStep.gu => '구마다 다른 지원이 있어요.',
        SetupStep.job => '일하는 곳에 따라 되는 지원도 있어요.',
        SetupStep.family => '해당하는 것을 모두 골라 주세요.',
        SetupStep.extra => '모두 골라 주세요. 없으면 건너뛰어도 돼요.',
        SetupStep.priority => '중요한 것을 누르면 메인화면에서 더 크게 보여요.',
        SetupStep.work || SetupStep.shop => '모르는 것은 안 골라도 돼요.',
        SetupStep.household => '가구 소득을 보는 지원이 있어요. 모르는 것은 안 골라도 돼요. 이 기기에만 저장해요.',
        SetupStep.house => '월세와 전세는 되는 지원이 달라요.',
        SetupStep.parent => '부모님께 말씀드리고 넣어 주세요. 이 기기에만 저장해요.',
      };

  String button(Answers a) => switch (this) {
        SetupStep.start => '시작하기',
        SetupStep.gu when a.gu != null => '${josa(a.gu!, '으로', '로')} 고르기',
        SetupStep.extra => a.extra.isEmpty ? '건너뛰기' : '다음',
        SetupStep.priority => '추천 혜택 보기',
        SetupStep.household => value(a).isEmpty ? '건너뛰기' : '다음',
        _ => '다음',
      };

  /// 꼭 답하지 않아도 되는 화면인지. 비어 있으면 버튼이 "건너뛰기"가 됩니다.
  bool get optional => const [SetupStep.extra, SetupStep.work, SetupStep.shop, SetupStep.house, SetupStep.parent, SetupStep.household].contains(this);

  /// "내 조건"에서 더 물어볼 수 있는 화면인지.
  bool offered(Answers a) => switch (this) {
        SetupStep.work => a[Q.job] == 'work',
        SetupStep.shop => a[Q.job] == 'self',
        SetupStep.house => a.stage != null,
        SetupStep.parent => a.has('parent'),
        _ => false,
      };

  /// 아직 답하지 않은 질문의 이름.
  List<String> missing(Answers a) {
    List<String> need(List<String> keys) => [for (final k in keys) if (a[k] == null) k];
    return switch (this) {
      SetupStep.me => [if (a.age == null) 'age'],
      SetupStep.sex => need([Q.sex]),
      SetupStep.live => need([Q.live, if (a[Q.live] == 'no') Q.when]),
      SetupStep.gu => need([Q.gu]),
      SetupStep.job => need([
          Q.job,
          ...switch (a[Q.job]) {
            'work' => [Q.workSame, if (a[Q.workSame] == 'no') Q.workGu],
            'self' => [Q.shopSame, if (a[Q.shopSame] == 'no') Q.shopGu],
            'none' => [Q.now],
            _ => const [],
          }
        ]),
      SetupStep.family => [
          if (a.family.isEmpty && !a.noFamily) 'family',
          if (a.has('parent')) ...need([Q.parentSame, if (a[Q.parentSame] == 'no') Q.parentGu]),
          if (a.has('kid')) ...[if (!a.kidKnown) 'kid', ...need([Q.nth, if (a.stage == null) Q.lived])],
          if (a.has('preg') && a.gu == '서구') ...need([Q.weeks]),
        ],
      _ => const [],
    };
  }

  /// "내 조건"에 적는 답. 고르지 않았으면 빈 글.
  String value(Answers a) {
    String join(Iterable<String?> parts) => parts.where((t) => t != null && t.isNotEmpty).join(', ');
    String? of(Map<String, String> names, String key) => names[a[key]];
    return switch (this) {
      SetupStep.me => a.age == null ? '' : '만 ${a.age}세',
      SetupStep.sex => of(const {'f': '여성', 'm': '남성', 'na': '비공개'}, Q.sex) ?? '',
      SetupStep.live => a[Q.live] == 'yes' ? join(['광주에 살아요', if (a.stage case final int n) _since[n]]) : join(['이사 예정', of(_when, Q.when)]),
      SetupStep.gu => a.gu ?? '',
      SetupStep.job => switch (a[Q.job]) {
          'none' => nowNames[a[Q.now]] ?? '',
          'work' => join(['직장인', if (a.workplace != null) '직장은 ${a.workplace}']),
          _ => join(['소상공인', if (a.workplace != null) '가게는 ${a.workplace}']),
        },
      SetupStep.family => a.family.isEmpty
          ? '없음'
          : join([for (final k in a.family) switch (k) { 'parent' => '부모님 (${a[Q.parentSame] == 'yes' ? '같은 집' : a[Q.parentGu] ?? '다른 곳'})', 'kid' => '아이', 'wed' => '예비 부부', 'multi' => '다문화 가족', _ => '임신' }]),
      SetupStep.extra => [for (final MapEntry(:key, :value) in extraGroups.entries) if (a.extra.contains(key)) value.name].join(', '),
      SetupStep.work => join([
          of(const {'sme': '중소기업', 'big': '대기업·공공기관'}, Q.company),
          for (final (v, t) in incomeOptions) if (v == a[Q.income] && t != '모름') t,
        ]),
      SetupStep.shop => join([
          of(const {'none': '직원 없음', 'some': '직원 있음'}, Q.staff),
          of(const {'under': '매출 1억 400만 원 미만', 'over': '매출 1억 400만 원 이상'}, Q.sales),
        ]),
      SetupStep.house => join([
          of(const {'월세': '월세', '전세': '전세'}, Q.rent),
          of(const {'no': '내 집 없음', 'yes': '내 집 있음'}, Q.house),
        ]),
      SetupStep.parent => join([
          a[Q.who],
          if (a.parentAge != null) '${a.parentAge}세',
          if (a[Q.parentSame] == 'no') of(const {'alone': '혼자 사세요', 'couple': '두 분이 사세요'}, Q.parentHome),
        ]),
      SetupStep.household => join([
          if (!a.has('parent')) of(const {'yes': '부모님과 따로', 'no': '부모님과 함께'}, Q.apart),
          for (final (v, t) in peopleOptions) if (v == a[Q.people]) t,
          incomeText(a[Q.monthly]),
        ]),
      _ => '',
    };
  }
}

/// 중요하다고 고른 분야를 적는 글.
String priorityText(Result r, String Function(String field) nameOf) {
  final picked = [for (final x in r.rank) if (x.picked) nameOf(x.field)];
  return picked.isEmpty ? '추천 그대로' : '${picked.join(', ')} 크게';
}

/// 아직 답하지 않은 첫 화면.
SetupStep? firstMissing(Answers a) {
  for (final s in flowSteps) {
    if (s.missing(a).isNotEmpty) return s;
  }
  return null;
}

/// 나이 아래의 설명. 두 번째 값이 true면 눈에 띄는 색으로 보여줍니다.
(String, bool) ageTip(int? n) => switch (n) {
      null => ('숫자를 누르면 바로 적을 수 있어요.', false),
      < 19 => ('청년 지원은 대부분 19세부터예요. 지금 되는 것을 보여드려요.', false),
      < 35 => ('청년 지원 나이에 모두 들어가요.', false),
      < 39 => ('34세까지인 지원은 제외하고, 39세까지인 지원을 보여드려요.', false),
      39 => ('39세도 되는지 애매한 지원이 있어요. 무엇을 물어보면 되는지 알려드려요.', true),
      _ => ('청년 지원은 대부분 39세까지예요. 나이와 상관없는 지원을 보여드려요.', false),
    };
