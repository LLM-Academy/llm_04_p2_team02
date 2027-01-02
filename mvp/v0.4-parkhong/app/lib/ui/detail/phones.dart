import 'package:material_ui/material_ui.dart';

import '../../domain/phones.dart';
import '../../domain/support.dart';
import '../links.dart';
import 'rows.dart';

/// 신청 안내와 확인할 것에 적힌 번호들. 누르면 바로 겁니다. 번호가 없으면 아무것도 보이지 않습니다.
class PhoneRows extends StatelessWidget {
  const PhoneRows(this.item, {super.key, this.z = 1});
  final Support item;
  final double z;

  @override
  Widget build(BuildContext context) {
    final seen = <String>{};
    final phones = [
      for (final p in [...phonesIn(item.when, contactLast: item.field == 'senior'), for (final t in item.ask) ...phonesIn(t)])
        if (seen.add(p.$2)) p,
    ];
    if (phones.isEmpty) return const SizedBox();
    return Section('전화로 물어보기', boxed: true, z: z, children: [
      RowBox([for (final (gu, number) in phones) LineRow('${gu ?? '전화'} $number', icon: 'phone', z: z, onTap: () => openLink(context, 'tel:$number'))]),
    ]);
  }
}
