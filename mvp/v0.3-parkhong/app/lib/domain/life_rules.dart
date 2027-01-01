/// 가족·육아와 소상공인 지원. 고른 답에 맞춰 금액과 조건이 달라져 코드로 적습니다.
/// 바탕: 홍경석 가족·육아 조사, 박홍 소상공인 조사. 공고 원문과 사람이 다시 대조해야 합니다.
library;

import 'answers.dart';
import 'support.dart';

/// www.광주아이키움.kr (한글 주소는 앱에서 열리지 않을 수 있어 바꿔 적음)
const _kium = 'https://www.xn--hc0by27bu6atul3dc6t.kr/main/contents/';
const _nthNames = ['', '첫째', '둘째', '셋째 이상'];

/// 2026년 12월 31일에 끝나는 지원들. 지나면 저절로 "올해 접수 끝"이 됩니다.
final _yearEnd = DateTime(2026, 12, 31);

class _Maker {
  _Maker(this.field, this.today, this.closed);
  final String field;
  final DateTime today;

  /// 접수가 끝났다고 자료에 적은 지원.
  final Map<String, String> closed;
  final items = <Support>[];

  void add(String id, String name, String short, String icon, String amount, String get, String when, List<String> yes, List<String> ask, String url,
      {int month = 0, DateTime? endsOn, bool open = true, Loan loan = Loan.no}) {
    if (closed[id] case final String note) {
      icon = 'closed';
      when = note;
      open = false;
      ask = [for (final t in ask) if (!t.contains('예산이 남았는지')) t];
    }
    items.add(Support(
      id: id, field: field, name: name, short: short, icon: icon, amount: amount, get: get, when: when, yes: yes, ask: ask, url: url, //
      verdict: ask.isEmpty ? Verdict.ok : Verdict.check,
      month: month,
      endsOn: endsOn,
      open: open && (endsOn == null || !dateAfter(today, endsOn)),
      loan: loan,
    ));
  }
}

bool dateAfter(DateTime a, DateTime b) => DateTime(a.year, a.month, a.day).isAfter(DateTime(b.year, b.month, b.day));

/// [within]은 가구 소득이 중위소득의 몇 % 안인지. 모르면 null.
List<Support> familySupports(Answers a, DateTime today, {bool? Function(int percent)? within, Map<String, String> closed = const {}}) {
  final m = _Maker('family', today, closed);
  final gu = a.gu!;
  final long = a.stage == null && a[Q.lived] == 'ge6'; // 그 구에 6개월 넘게 살았는지
  // 태어난 달부터 이번 달까지 몇 개월인지
  final age = a.has('kid') && a.kidKnown ? (today.year - a.kidYear!) * 12 + today.month - a.kidMonth! : null;

  if (age != null) {
    final nth = int.parse(a[Q.nth] ?? '1'), first = nth == 1, who = _nthNames[nth];
    if (age < 24) {
      m.add('b1', '부모급여', '부모급여', 'coin', age < 12 ? '월 100만 원' : '월 50만 원', '0세 월 100만 원, 1세 월 50만 원. 어린이집을 다니면 차액', //
          '주민센터, 복지로에서 신청', ['아이가 0~23개월에 들어갑니다.'], [], '${_kium}childNewAdo25', month: age < 12 ? 1000000 : 500000);
    }
    if (age < 108) {
      m.add('b2', '아동수당', '아동수당', 'baby', '월 10만 5천 원', '광주 월 10만 5천 원', '주민센터, 온라인에서 신청', ['2026년 기준 9세 미만입니다.'], [], '${_kium}infant2', month: 105000);
    }
    if (age < 24) {
      m.add('b3', '첫만남이용권', '첫만남이용권', 'gift', first ? '200만 원' : '300만 원', '$who ${first ? 200 : 300}만 원 바우처. 출생일부터 2년 안에 사용', //
          '동 행정복지센터, 복지로, 정부24에서 신청', ['출생신고한 $who 아이입니다.'],
          age < 12 ? [] : ['태어난 지 1년이 지났어요. 안내마다 1년, 2년으로 달라서 주민센터에 확인하세요.'], '${_kium}childNewAdo22');
    }
    if (a.kidYear! >= (first ? 2026 : 2025)) {
      m.add('b4', '출생가정 축하 상생카드', '출생축하 카드', 'card', '50만 원', '상생카드 50만 원', //
          first ? '첫째는 출생신고 때 동 행정복지센터에서 신청' : '둘째부터는 태어난 지 12개월 뒤 동 행정복지센터에서 신청',
          [first ? '2026년 이후에 태어난 첫째입니다.' : '2025년 이후에 태어난 둘째 이상입니다.', if (long) '$gu에 6개월 넘게 살았습니다.'],
          long ? [] : ['아이가 태어나기 3개월 전부터 부모 중 한 명이 광주에 살았나요?'], '${_kium}childNewAdo33');
    }
    final cash = switch (gu) {
      '동구' => const ['', '20만 원', '20만 원', '20만 원'],
      '서구' => const ['', '', '', '20만 원'],
      '남구' => const ['', '', '10만 원', '20만 원부터'],
      '북구' => const ['', '', '10만 원', '20만 원'],
      _ => const ['', '', '20만 원', '45만 원부터'],
    }[nth];
    if (cash.isNotEmpty && age < 12) {
      m.add('b13', '$gu 출생축하금', '출생축하금', 'gift', cash, '$who $cash', '출생신고 때 동 행정복지센터에서 신청', ['$gu에서 $who 아이에게 줍니다.'],
          ['출생신고 때 신청하는 지원입니다. 아직 받지 않았다면 지금도 되는지 물어보세요.'], '${_kium}childnewado21');
    }
    final escort = switch (gu) {
      '동구' => (19, '무료', '062-670-0575', '18세까지', '병원에 함께 가 줌. 동구는 무료'),
      '남구' => (19, '무료', '062-670-0577', '18세까지', '병원에 함께 가 줌. 남구는 무료'),
      '북구' => (13, '1,000원에 이용', '062-251-4921', '12세까지', '병원에 함께 가 줌. 북구 이용료 1,000원'),
      '광산구' => (13, '이용료 돌려줌', '062-942-9332', '12세까지', '병원에 함께 가 줌. 이용료를 나중에 돌려줌'),
      _ => null,
    };
    if (escort != null && age < escort.$1 * 12) {
      m.add('b5', '아동 병원동행', '병원 동행', 'hospital', escort.$2, escort.$5, '전화 신청 ${escort.$3}', ['$gu에 살고, ${escort.$4}에 들어갑니다.'], [], '${_kium}infant40',
          endsOn: gu == '광산구' ? _yearEnd : null);
    }
    final staff = a[Q.staff];
    if (a.jobNow == 'self' && staff != 'some' && age < 12) {
      final none = a[Q.insurance] == 'no';
      m.add('b6', '고용보험 미적용자 출산급여', '출산급여', 'receipt', '150만 원', '출산 시 150만 원', '출산일부터 1년 안에 고용24에서 신청', [
        if (staff != null) '직원이 없는 1인 사장님입니다.',
        if (none) '고용보험에 가입하지 않았습니다.',
      ], [
        if (staff == null) '직원이 없는 1인 사장님인가요?',
        if (!none) '고용보험에 가입하지 않았나요?',
      ], 'https://m.work24.go.kr/cm/c/f/1100/selecSystInfo.do?systClId=SC00000250&systId=SI00000533');
    }
    if (gu == '북구' && age <= 24) {
      m.add('b7', '아이맘 교통비 (택시 쿠폰)', '택시 쿠폰', 'taxi', '5만 원', '병원 갈 때 쓰는 택시 쿠폰 5만 원', '온라인, 방문 신청. 062-410-8028', //
          [long ? '24개월 이하 아이가 있고, 북구에 6개월 넘게 살았습니다.' : '24개월 이하 아이가 있습니다.'],
          [if (!long) '부모 중 한 명이 북구에 6개월 넘게 살았나요?', '안내가 2025년에 고친 것입니다. 지금도 하는지 전화로 확인하세요.'], '${_kium}infant39');
    }
    if (age >= 3 && age < 156) {
      final fits = within?.call(250);
      m.add('b8', '아이돌봄서비스', '아이돌봄', 'stroller', '이용료 일부', '시간당 기본 12,790원. 중위소득 250% 이하는 소득에 따라 일부 지원', //
          '주민센터에서 소득 판정 후 구별 기관. 대표번호 1577-2514', 
          ['생후 3개월~12세 아이가 있습니다.', if (fits == true) '가구 소득이 중위소득 250% 이하로 보입니다.'],
          ['돌볼 사람이 없는 가정인가요?', if (fits == null) '가구 소득이 중위소득 250% 이하인가요?', if (fits == false) '가구 소득이 중위소득 250%를 넘어 보입니다. 이용료를 모두 내야 할 수 있으니 확인하세요.'], '${_kium}infant15');
    }
    if (age <= 1) {
      m.add('b14', '산모·신생아 건강관리', '산모·신생아 관리', 'care', '방문 10~25일', '건강관리사가 10~25일 방문. 지원금은 소득에 따라 다름', //
          '보건소, 복지로, 정부24. 출산 후 30일 안에 신청하는 것이 안전', ['최근에 출산한 가정입니다.'], ['소득에 따라 지원금이 다릅니다.', '신청 기한이 안내마다 30일, 60일로 다릅니다. 보건소에 확인하세요.'], '${_kium}childNewAdo10');
    }
  }

  final pregnant = a.has('preg');
  if (pregnant) {
    m.add('b15', '임신·출산 진료비', '임신·출산 진료비', 'health', '100만 원', '임신 1회 100만 원 바우처', '건강보험공단(1577-1000), 국민행복카드 카드사', //
        [a[Q.sex] == 'm' ? '배우자가 임신 중입니다.' : '임신 중입니다.'], [], '${_kium}prgncyInftiy2');
    if (gu == '서구' && a[Q.weeks] != 'lt16') {
      m.add('b16', '모아모아 행복보따리', '행복보따리', 'gift', '10만 원 상당', '출산용품 10만 원 상당', '행정복지센터, 서구보건소, 정부24. 062-350-4137', //
          ['서구에 사는 16주 이상 임신부입니다.'], [], '${_kium}prgncyInftiy28');
    }
    m.add('b17', '임신부 가사지원', '임신부 가사지원', 'closed', '최대 20만 원', '청소, 정리수납 비용 최대 20만 원', '2026년 하반기는 7/28~9/30. 내년 모집은 확인 필요', //
        ['임신 중입니다.'], ['광주 5개 구에 3개월 넘게 살았나요?'], '${_kium}prgncyInftiy25', open: false);
  }
  if (gu == '동구' && (pregnant || (age != null && age <= 24))) {
    m.add('b18', '맘택시', '맘택시', 'taxi', '월 최대 3만 원', '택시비 월 최대 3만 원', '보건소, 행정복지센터, 보조금24. 062-608-3332', //
        [pregnant ? '동구에 사는 임신부입니다.' : '동구에 살고, 24개월 이하 아이가 있습니다.'], [], '${_kium}prgncylnftiy13');
  }
  return m.items;
}

List<Support> shopSupports(Answers a, DateTime today, {Map<String, String> closed = const {}}) {
  if (a.jobNow != 'self') return const [];
  final m = _Maker('shop', today, closed);
  const biz = 'https://www.gjbizinfo.or.kr/online.do?pageId=www63';
  const detail = 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000';
  final staff = a[Q.staff], sales = a[Q.sales], insurance = a[Q.insurance], shopGu = a.workplace;
  // 광주에서 하는 지원은 가게가 광주 밖이면 확인이 필요함
  final far = [if (shopGu == outside) '가게가 광주 밖에 있어도 되는지 확인하세요.'];

  if (sales != 'over') {
    m.add('b9', '소상공인 경영안정 바우처', '경영안정 바우처', 'card', '25만 원', '25만 원 바우처', '12월 31일 18시까지 소상공인24에서 신청', //
        [if (sales == 'under') '2025년 매출이 1억 400만 원 미만입니다.'], [if (sales != 'under') '2025년 매출이 0원보다 많고 1억 400만 원 미만인가요?'], 'https://voucher.sbiz24.kr/',
        endsOn: _yearEnd);
  }
  if (staff == 'none' && insurance != 'no') {
    m.add('b10', '1인 소상공인 사회보험료', '사회보험료', 'shield', '낸 보험료 일부', '낸 고용보험료 20%, 산재보험료 50% (최대 3년)', '12월 31일 17시까지 광주 기업지원시스템에서 신청', [
      '직원이 없는 1인 사장님입니다.',
      if (insurance == 'yes') '고용보험이나 산재보험에 가입했습니다.',
    ], [
      if (insurance != 'yes') '고용보험이나 산재보험에 가입했나요?',
      ...far,
    ], biz, endsOn: _yearEnd);
  }
  if (staff == null) {
    m.add('b19', '소상공인 사회보험료', '사회보험료', 'shield', '낸 보험료 일부', '혼자 일하면 낸 고용보험료 20%, 산재보험료 50%. 직원이 있으면 두루누리 지원을 뺀 사업주 부담분', //
        '12월 31일 17시까지 광주 기업지원시스템에서 신청', ['소상공인입니다.'], ['직원이 있나요? 있다면 10명보다 적나요?', '고용보험이나 산재보험에 가입했나요?', ...far], biz, endsOn: _yearEnd);
  }
  if (staff == 'some') {
    m.add('b19', '직원이 있는 소상공인 사회보험료', '사회보험료', 'shield', '사업주 부담분', '두루누리 지원을 뺀 사업주 부담분', '12월 31일 17시까지 광주 기업지원시스템에서 신청', //
        ['직원이 있는 사장님입니다.'], ['직원이 10명보다 적나요?', '두루누리 지원을 받고 있나요?', ...far], biz, endsOn: _yearEnd);
  }
  if (insurance != 'no') {
    m.add('b11', '자영업자 고용보험료 지원', '고용보험료', 'receipt', '50~80% 지원', '낸 보험료의 50~80% (최대 5년)', '예산이 떨어질 때까지 소상공인24에서 신청', //
        ['자영업자입니다.'], ['자영업자 고용보험에 가입했나요?', '예산이 남았는지 확인하세요.'], '${detail}117022');
  }
  if ((shopGu ?? a.gu) == '광산구' && sales != 'over') {
    m.add('b20', '광산구 카드수수료 지원', '카드수수료', 'percent', '최대 30만 원', '카드매출의 0.4%, 최대 30만 원', '12월 31일까지 광산구청 방문, 이메일', [
      shopGu != null ? '가게가 광산구에 있습니다.' : '광산구 사장님입니다.',
      if (sales == 'under') '2025년 매출이 2억 원 이하입니다.',
    ], [
      shopGu != null ? '빌려 쓰는 가게인가요?' : '가게가 광산구에 있고, 빌려 쓰는 가게인가요?',
      if (sales != 'under') '2025년 매출이 2억 원 이하인가요?',
    ], '${detail}128272', endsOn: _yearEnd);
  }
  m.add('b12', '소상공인 특례보증', '특례보증', 'key', '대출 보증', '최대 5천만 원 대출 보증, 1년간 이자 3~4% 지원', '예산이 떨어질 때까지. 보증드림 앱, 광주신용보증재단', //
      ['자영업자입니다.'], ['신용점수(NICE)가 350점 이상인가요?', '예산이 남았는지 확인하세요.', ...far], '${detail}120715', loan: Loan.repay);
  return m.items;
}
