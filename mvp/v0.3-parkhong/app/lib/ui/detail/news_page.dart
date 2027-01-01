import 'package:material_ui/material_ui.dart';

import '../../domain/catalog.dart';
import '../../domain/support.dart';
import '../../state/app_state.dart';
import '../common.dart';
import '../theme.dart';
import 'item_page.dart';
import 'rows.dart';

/// 새 소식: 자료를 올린 날마다 새로 들어온 지원과 바뀐 지원. 내 조건에 맞는 것만 이름을 보여줍니다.
class NewsPage extends StatelessWidget {
  const NewsPage({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!, z = r.large ? 1.1 : 1.0, checked = state.catalog.checkedAt;
    final mine = {for (final x in r.supports) if (dataKey(x).isNotEmpty) dataKey(x): x};
    return DetailFrame(
      color: C.plain,
      title: '새 소식',
      subtitle: '${checked.year}년 ${checked.month}월 ${checked.day}일에 확인한 자료예요.',
      z: z,
      children: [
        if (state.catalog.news.isEmpty) Words('아직 새로 올라온 것이 없어요. 새 지원이 들어오거나 내용이 바뀌면 여기에 모아 드려요.', style: ts(16, z: z)),
        for (final n in newsByDay(state.catalog.news))
          Section('${n.date.month}월 ${n.date.day}일', z: z, children: [
            for (final (title, keys) in [('새로 들어온 지원', n.added), ('바뀐 지원', [...n.changed.keys])])
              if (keys.isNotEmpty) ...[
                Padding(padding: const EdgeInsets.only(top: 6, bottom: 2), child: Words('$title ${keys.length}건', style: ts(14.5, weight: w600, color: C.sub, z: z))),
                ...divided([for (final k in keys) if (mine[k] case final x?) _row(context, x, n.changed[k], z)]),
                if (keys.where((k) => !mine.containsKey(k)).length case final others when others > 0)
                  Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Words('내 조건에 맞지 않는 지원 $others건', style: ts(14.5, color: C.sub, z: z))),
              ],
          ]),
        Words('가족·육아와 소상공인의 기본 지원은 앱을 업데이트할 때 바뀌어요.', style: ts(14, color: C.sub, z: z)),
      ],
    );
  }

  Widget _row(BuildContext context, Support x, List<String>? what, double z) => Tappable(
        onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ItemPage(x.id, fromNews: true))),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 11),
          child: Row(children: [
            IconTile(x.icon, color: infoOf(x.field).card, size: 40 * z),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Words(x.name, style: ts(16, weight: w600, height: 1.35, z: z)),
                Words(what == null ? (x.amount.isNotEmpty ? x.amount : x.get) : '바뀐 것: ${what.join(', ')}', style: ts(14.5, height: 1.4, color: what == null ? C.sub : C.blue, z: z)),
              ]),
            ),
            const LineIcon('next', size: 18, color: C.sub),
          ]),
        ),
      );
}
