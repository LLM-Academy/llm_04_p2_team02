/// 여러 규칙에서 함께 쓰는 작은 도구.
library;

/// 순서가 같은 것끼리는 원래 차례를 지키는 정렬. (Dart의 List.sort는 차례가 바뀔 수 있음)
List<T> stableSorted<T>(Iterable<T> source, int Function(T a, T b) compare) {
  final indexed = source.indexed.toList()
    ..sort((a, b) {
      final c = compare(a.$2, b.$2);
      return c != 0 ? c : a.$1.compareTo(b.$1);
    });
  return [for (final (_, x) in indexed) x];
}

/// 받침이 있으면 [withFinal], 없으면 [without]를 붙입니다. 예: 어머니를, 가게는, 북구로
String josa(String word, String withFinal, String without) {
  final code = word.codeUnitAt(word.length - 1) - 0xAC00;
  return word + (code % 28 != 0 ? withFinal : without);
}

/// 1000 → 1,000
String comma(int n) => n.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+$)'), (m) => '${m[1]},');

/// 1105000 → 110만 5천 원
String won(int n) {
  final man = n ~/ 10000, rest = n % 10000;
  return '${[
    if (man > 0) '$man만',
    if (rest > 0) rest % 1000 == 0 ? '${rest ~/ 1000}천' : comma(rest),
  ].join(' ')} 원';
}

String isoDate(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

DateTime dateOnly(DateTime d) => DateTime(d.year, d.month, d.day);
DateTime addDays(DateTime d, int n) => DateTime(d.year, d.month, d.day + n);

/// 1970년 1월 1일부터 센 날. 시간대나 시각과 상관없이 날짜만 봅니다.
int dayNumber(DateTime d) => DateTime.utc(d.year, d.month, d.day).millisecondsSinceEpoch ~/ Duration.millisecondsPerDay;
int daysBetween(DateTime from, DateTime to) => dayNumber(to) - dayNumber(from);
