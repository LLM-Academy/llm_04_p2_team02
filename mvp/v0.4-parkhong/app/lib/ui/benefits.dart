import 'package:material_ui/material_ui.dart';

import '../domain/benefits_match.dart';
import '../domain/util.dart';
import '../state/app_state.dart';
import 'common.dart';
import 'detail/rows.dart';
import 'links.dart';
import 'theme.dart';

/// 정부24의 혜택 찾기. 공공데이터를 연결하기 전에 대신 엽니다.
const _gov24 = 'https://www.gov.kr/portal/rcvfvrSvc/main';

/// "더 살펴볼 혜택 305건". 점선 테두리로, 사람이 확인한 지원과 다른 것임을 보입니다.
///
/// [peek]이면 타일처럼 처음에는 설명을 보여주고, 한 번 더 누르면 이동합니다.
class BenefitsCard extends StatefulWidget {
  const BenefitsCard({super.key, required this.z, this.peek = false});
  final double z;
  final bool peek;

  @override
  State<BenefitsCard> createState() => _BenefitsCardState();
}

class _BenefitsCardState extends State<BenefitsCard> {
  bool _peeked = false;

  Future<void> _tap(AppState state, bool ready) async {
    if (state.benefitsState == BenefitsState.failed) return state.lookForBenefits();
    if (widget.peek && ready && !_peeked) return setState(() => _peeked = true);
    await Navigator.push(context, MaterialPageRoute<void>(builder: (_) => const BenefitsPage()));
    if (mounted) setState(() => _peeked = false);
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), z = widget.z, found = state.benefits, ready = state.benefitsState == BenefitsState.ready;
    final local = found.where((m) => m.item.local).length;
    final (String lead, String title, String sub) = switch (state.benefitsState) {
      BenefitsState.ready when _peeked => ('자격을 확정한 것은 아니에요', '${found.length}건 모두 보기', '행정안전부 공공서비스 목록에서 내 답과 어긋나지 않는 것만 모았어요.'),
      BenefitsState.ready => ('공공데이터에서 자동으로 찾은 것', '더 살펴볼 혜택 ${found.length}건', '광주 $local · 전국 ${found.length - local} · 맞은 조건 표시'),
      BenefitsState.looking => ('공공데이터로 더 찾기', '더 살펴볼 혜택', '찾고 있어요.'),
      BenefitsState.failed => ('공공데이터로 더 찾기', '더 살펴볼 혜택', '지금은 불러오지 못했어요. 누르면 다시 찾아요.'),
      BenefitsState.none => ('공공데이터로 더 찾기', '더 살펴볼 혜택', '준비 중이에요. 광주와 전국의 혜택을 모을게요.'),
    };
    return Semantics(
      liveRegion: _peeked,
      child: CustomPaint(
        foregroundPainter: const _DashBox(),
        child: Tappable(
          key: const ValueKey('benefits'),
          onTap: () => _tap(state, ready),
          label: '$lead. $title. $sub',
          color: const Color(0x66fffdf7),
          radius: 20,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(17, 9, 14, 9),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Words(lead, style: ts(14, weight: w600, height: 1.35, color: C.sub, z: z)),
                  Words(title, style: ts(17, weight: w700, height: 1.4, z: z)),
                  Words(sub, style: ts(14, height: 1.4, color: C.sub, z: z)),
                ]),
              ),
              if (ready) ...[const SizedBox(width: 8), LineIcon('next', size: 20 * z, stroke: 2.2)],
            ]),
          ),
        ),
      ),
    );
  }
}

/// 점선 테두리.
class _DashBox extends CustomPainter {
  const _DashBox();

  @override
  void paint(Canvas canvas, Size size) {
    final line = Paint()
      ..color = const Color(0xff8d8468)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.3;
    final path = Path()..addRRect(RRect.fromRectAndRadius((Offset.zero & size).deflate(.65), const Radius.circular(20)));
    for (final m in path.computeMetrics()) {
      for (var at = 0.0; at < m.length; at += 7) {
        canvas.drawPath(m.extractPath(at, at + 4), line);
      }
    }
  }

  @override
  bool shouldRepaint(_DashBox old) => false;
}

/// 공공데이터에서 찾은 혜택의 목록. 이름으로 찾을 수 있고, 누르면 공식 안내가 열립니다.
class BenefitsPage extends StatefulWidget {
  const BenefitsPage({super.key});

  @override
  State<BenefitsPage> createState() => _BenefitsPageState();
}

class _BenefitsPageState extends State<BenefitsPage> {
  String _find = '', _only = '';

  /// 한 묶음에서 보여주는 수. 수백 건을 한꺼번에 그리지 않습니다.
  final _shown = <String, int>{};
  static const _step = 20;

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context), r = state.result!, z = r.large ? 1.1 : 1.0, all = state.benefits;
    final day = state.benefitsDay;
    if (state.benefitsState != BenefitsState.ready || all.isEmpty) {
      return DetailFrame(
        color: C.sky,
        z: z,
        title: '더 살펴볼 혜택',
        subtitle: state.benefitsState == BenefitsState.ready ? '내 조건으로 찾은 것이 없어요' : '준비 중이에요',
        bottom: BigButton('정부24에서 찾아보기', onTap: () => openLink(context, _gov24)),
        children: [
          SoftCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Words('공공데이터를 연결하면 광주와 전국의 공공서비스 가운데 내 조건과 어긋나지 않는 것을 자동으로 모아 보여드려요.', style: ts(16, z: z)),
              const SizedBox(height: 10),
              Words('지금은 정부24에서 직접 찾아볼 수 있어요. 고른 조건은 넘기지 않아요.', style: ts(15, color: C.sub, z: z)),
            ]),
          ),
        ],
      );
    }
    final words = _find.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty);
    // 눌러서 골라 보는 칸: 맞은 조건마다 몇 건인지. 모두에 해당하거나 하나뿐이면 고를 것이 없어서 두지 않습니다.
    // 늘 같은 순서로: 광주, 우리 구, 하는 일과 가족, 청년
    int place(String name) => name == '광주' ? 0 : name.endsWith('구') ? 1 : name == '청년' ? 3 : 2;
    final kinds = {
      for (final name in stableSorted({for (final m in all) ..._kindsOf(m)}.toList(), (a, b) => place(a) - place(b)))
        if (all.where((m) => _kindsOf(m).contains(name)).length case final n when n < all.length) name: n,
    };
    final only = kinds.containsKey(_only) ? _only : '';
    final shown = [for (final m in all) if ((only.isEmpty || _kindsOf(m).contains(only)) && words.every('${m.item.name} ${m.item.by} ${m.item.get}'.contains)) m];
    final groups = [('광주', [for (final m in shown) if (m.item.local) m]), ('전국', [for (final m in shown) if (!m.item.local) m])];
    return DetailFrame(
      color: C.sky,
      z: z,
      title: '더 살펴볼 혜택',
      subtitle: '공공데이터에서 자동으로 찾은 ${all.length}건',
      children: [
        SoftCard(color: C.amberBg, child: Words('내 답과 어긋나지 않는 것만 모았어요. 자격을 확정한 것은 아니에요.', style: ts(15, weight: w600, height: 1.45, color: C.amber, z: z))),
        const SizedBox(height: 10),
        TextField(
          onChanged: (t) => setState(() {
            _find = t;
            _shown.clear();
          }),
          textInputAction: TextInputAction.search,
          style: ts(16, z: z),
          decoration: InputDecoration(
            hintText: '이름이나 기관으로 찾기',
            hintStyle: ts(16, color: C.sub, z: z),
            filled: true,
            fillColor: C.card,
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: const BorderSide(color: C.line)),
          ),
        ),
        if (kinds.length > 1) ...[
          const SizedBox(height: 10),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final (name, n) in [('', all.length), for (final MapEntry(:key, :value) in kinds.entries) (key, value)])
              _KindChip('${name.isEmpty ? '모두' : name} $n', on: only == name, z: z, onTap: () => setState(() {
                    _only = name;
                    _shown.clear();
                  })),
          ]),
        ],
        const SizedBox(height: 14),
        if (shown.isEmpty) Words('찾는 말이 들어간 혜택이 없어요.', style: ts(16, color: C.sub, z: z)),
        for (final (name, list) in groups)
          if (list.isNotEmpty)
            Section('$name ${list.length}건', z: z, children: [
              ...divided([for (final m in list.take(_shown[name] ?? _step)) _BenefitRow(m, z: z)]),
              if (list.length > (_shown[name] ?? _step)) LinkButton('${list.length - (_shown[name] ?? _step)}건 더 보기', onTap: () => setState(() => _shown[name] = (_shown[name] ?? _step) + _step * 2)),
            ]),
        Words(['사람이 원문을 확인한 지원은 메인화면에 있어요.', if (day != null) '행정안전부 공공서비스 정보, ${day.year}년 ${day.month}월 ${day.day}일에 받음'].join('\n'), style: ts(14, color: C.sub, z: z)),
      ],
    );
  }
}

/// 골라 볼 수 있는 이름. 나이가 맞은 것 가운데 만 40세까지인 것만 "청년"이라고 적습니다. 출산 지원은 만 44세까지인 것이 많습니다.
List<String> _kindsOf(BenefitMatch m) => [
      if (m.item.local) '광주',
      for (final name in m.matched)
        if (name == '나이') ...[if (m.item.maxAge! <= 40) '청년'] else if (name != '성별' && name != '광주') name,
    ];

class _KindChip extends StatelessWidget {
  const _KindChip(this.text, {required this.on, required this.z, required this.onTap});
  final String text;
  final bool on;
  final double z;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Tappable(
        onTap: onTap,
        selected: on,
        color: on ? C.picked : C.card,
        radius: 24,
        border: BorderSide(color: on ? C.strong : C.line, width: on ? 2 : 1),
        child: Container(
          constraints: const BoxConstraints(minHeight: 48, minWidth: 56),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          child: Center(widthFactor: 1, heightFactor: 1, child: Words(text, style: ts(15, weight: on ? w700 : w600, height: 1.3, z: z))),
        ),
      );
}

class _BenefitRow extends StatelessWidget {
  const _BenefitRow(this.match, {required this.z});
  final BenefitMatch match;
  final double z;

  @override
  Widget build(BuildContext context) {
    final (:item, :matched) = match;
    return Tappable(
      onTap: () => openLink(context, item.url),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Words(item.name, tail: item.by, tailStyle: ts(14, color: C.sub, z: z), style: ts(16.5, weight: w700, height: 1.35, z: z)),
              if (item.target.isNotEmpty) Words('대상 ${item.target}', maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(14.5, height: 1.4, z: z)),
              if (item.get.isNotEmpty) Words(item.get, maxLines: 2, overflow: TextOverflow.ellipsis, style: ts(14.5, height: 1.4, color: C.sub, z: z)),
              if (item.when.isNotEmpty) Words('신청 ${item.when}', maxLines: 1, overflow: TextOverflow.ellipsis, style: ts(14, height: 1.4, color: C.sub, z: z)),
              if (matched.isNotEmpty) Words('맞은 조건: ${matched.join(', ')}', style: ts(14, weight: w600, height: 1.45, color: C.blue, z: z)),
            ]),
          ),
          const SizedBox(width: 8),
          const LineIcon('next', size: 18, color: C.sub),
        ]),
      ),
    );
  }
}
