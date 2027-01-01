/// 메인화면 타일의 자리. 추천 비율과 가장 비슷한 크기가 되도록 줄 묶음을 쌓아 봅니다.
library;

import 'util.dart';

/// 왼쪽 칸(1부터), 위 칸(1부터), 폭, 높이.
typedef Cell = (int col, int row, int width, int height);

int _area(Cell c) => c.$3 * c.$4;

class _Block {
  const _Block(this.height, this.cells);
  final int height;
  final List<Cell> cells;
}

/// 맨 위 묶음. 첫 칸이 가장 큰 타일입니다.
const _tops = {
  6: [
    _Block(5, [(1, 1, 4, 5), (5, 1, 2, 3), (5, 4, 2, 2)]),
    _Block(4, [(1, 1, 4, 4), (5, 1, 2, 2), (5, 3, 2, 2)]),
    _Block(4, [(1, 1, 4, 4), (5, 1, 2, 4)]),
    _Block(3, [(1, 1, 4, 3), (5, 1, 2, 3)]),
    _Block(3, [(1, 1, 6, 3)]),
    _Block(2, [(1, 1, 4, 2), (5, 1, 2, 2)]),
  ],
  4: [
    _Block(3, [(1, 1, 4, 3)]),
    _Block(2, [(1, 1, 4, 2)]),
  ],
};
const _adds = {
  6: [
    _Block(3, [(1, 1, 4, 3), (5, 1, 2, 3)]),
    _Block(3, [(1, 1, 3, 3), (4, 1, 3, 3)]),
    _Block(2, [(1, 1, 4, 2), (5, 1, 2, 2)]),
    _Block(2, [(1, 1, 3, 2), (4, 1, 3, 2)]),
    _Block(2, [(1, 1, 2, 2), (3, 1, 2, 2), (5, 1, 2, 2)]),
    _Block(1, [(1, 1, 6, 1)]),
    _Block(1, [(1, 1, 3, 1), (4, 1, 3, 1)]),
  ],
  4: [
    _Block(3, [(1, 1, 4, 3)]),
    _Block(2, [(1, 1, 4, 2)]),
    _Block(2, [(1, 1, 2, 2), (3, 1, 2, 2)]),
    _Block(1, [(1, 1, 4, 1)]),
  ],
};

class TileLayout {
  const TileLayout(this.cells, this.rows);

  /// 비중이 큰 것부터의 자리.
  final List<Cell> cells;
  final int rows;
}

final _memo = <String, TileLayout>{};

/// [weights]는 큰 것부터. [cols]는 6, 글자가 큰 화면은 4.
TileLayout layoutTiles(List<double> weights, int cols) => _memo.putIfAbsent('$cols:${weights.map((w) => w.toStringAsFixed(3)).join(',')}', () => _search(weights, cols));

TileLayout _search(List<double> weights, int cols) {
  final adds = _adds[cols]!, n = weights.length, sum = weights.fold(0.0, (a, b) => a + b);
  TileLayout? best;
  var bestCost = double.infinity;

  void test(_Block top, List<_Block> below) {
    var rows = top.height, flip = false;
    final all = [...top.cells];
    for (final b in below) {
      // 큰 칸이 왼쪽, 오른쪽으로 번갈아 놓이게
      final even = b.cells.every((c) => _area(c) == _area(b.cells.first));
      if (!even) flip = !flip;
      all.addAll(b.cells.map((c) => (!even && flip ? cols + 2 - c.$1 - c.$3 : c.$1, c.$2 + rows, c.$3, c.$4)));
      rows += b.height;
    }
    final sorted = stableSorted(all, (a, b) => _area(b) - _area(a));
    if (sorted.first != all.first) return; // 가장 큰 타일은 맨 위 왼쪽
    final total = sorted.fold(0, (a, c) => a + _area(c));
    // 보통 폰에서 한 화면을 알맞게 채우는 여섯 줄쯤이 되게 합니다. 4칸 화면은 어차피 길어서 줄이 적은 쪽이 낫습니다.
    var cost = (cols == 6 ? (rows - 6).abs() : rows) * .02 + sorted.where((c) => c.$4 == 1).length * .1; // 납작한 타일은 꼭 필요할 때만
    for (final (i, c) in sorted.indexed) {
      cost += (_area(c) / total - weights[i] / sum).abs();
    }
    if (cost < bestCost - 1e-9) {
      bestCost = cost;
      best = TileLayout(sorted, rows);
    }
  }

  void walk(_Block top, List<_Block> below, int left, int from) {
    if (left == 0) return test(top, below);
    for (var i = from; i < adds.length; i++) {
      if (adds[i].cells.length <= left) walk(top, [...below, adds[i]], left - adds[i].cells.length, i);
    }
  }

  for (final top in _tops[cols]!) {
    if (top.cells.length <= n) walk(top, const [], n - top.cells.length, 0);
  }
  return best!;
}

enum TileKind {
  /// 분야 타일
  field,

  /// 문화, 채팅
  tool,

  /// 곧 끝나는 지원, 따로 켠 다른 분야
  flat,
}

class TileSpec {
  const TileSpec(this.kind, this.key, this.cell);
  final TileKind kind;

  /// 분야 이름이나 chat, due, closed
  final String key;
  final Cell cell;
}

class HomePlan {
  const HomePlan(this.cols, this.tiles, this.rows);
  final int cols, rows;
  final List<TileSpec> tiles;
}

/// [upper] 추천 순서대로 큰 타일 자리에 놓을 분야와 비중, [tools] 그 아래 한 줄, [due] 곧 끝나는 지원, [extras] 켜 둔 다른 분야.
HomePlan planHome({required int cols, required List<(String, double)> upper, required List<String> tools, required bool due, required List<String> extras}) {
  final tiles = <TileSpec>[];
  void line(List<(TileKind, String)> row, int at, int height) {
    final w = cols ~/ row.length;
    for (final (i, (kind, key)) in row.indexed) {
      tiles.add(TileSpec(kind, key, (1 + i * w, at, w, height)));
    }
  }

  final layout = layoutTiles([for (final (_, w) in upper) w], cols);
  for (final (i, (field, _)) in upper.indexed) {
    tiles.add(TileSpec(TileKind.field, field, layout.cells[i]));
  }
  final ordered = stableSorted(tiles, (a, b) => a.cell.$2 != b.cell.$2 ? a.cell.$2 - b.cell.$2 : a.cell.$1 - b.cell.$1);
  tiles
    ..clear()
    ..addAll(ordered);

  var r = layout.rows + 1;
  // 하나뿐이거나 위의 타일이 많으면 납작하게 해서 한 화면에 들어오게 합니다.
  final height = tools.length == 1 || cols == 6 && layout.rows > 7 ? 1 : 2;
  line([for (final t in tools) (TileKind.tool, t)], r, height);
  r += height;
  if (due) line([(TileKind.flat, 'due')], r++, 1);
  for (var i = 0; i < extras.length; i += 2) {
    line([for (final f in extras.skip(i).take(2)) (TileKind.flat, f)], r++, 1);
  }
  return HomePlan(cols, tiles, r - 1);
}
