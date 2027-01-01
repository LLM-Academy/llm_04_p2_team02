library;

final _full = RegExp(r'(?:(동구|서구|남구|북구|광산구) )?(?<![\d-])(0\d{1,2}-\d{3,4}(?:-\d{4})?|1\d{3}-\d{4})(?![\d-])');
final _short = RegExp(r'(?<![\d,.-])1\d{2,3}(?![\d,.-]|개|원|명)');

/// 신청 안내에 적힌 전화번호. 앞의 값은 "북구"처럼 구마다 번호가 다를 때의 구 이름입니다.
/// 노인복지 안내는 "시기 · 방법 · 문의" 차례라서, 129 같은 짧은 번호는 마지막 칸에서만 찾습니다.
List<(String?, String)> phonesIn(String text, {bool contactLast = false}) {
  final found = <(String?, String)>[for (final m in _full.allMatches(text)) (m[1], m[2]!)];
  if (contactLast && text.contains(' · ')) {
    found.addAll([for (final m in _short.allMatches(text.split(' · ').last)) (null, m[0]!)]);
  }
  final seen = <String>{};
  return [for (final p in found) if (seen.add(p.$2)) p];
}
