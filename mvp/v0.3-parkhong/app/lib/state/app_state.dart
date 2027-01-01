import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:url_launcher/url_launcher.dart';

import '../domain/answers.dart';
import '../domain/benefits.dart';
import '../domain/benefits_match.dart';
import '../domain/catalog.dart';
import '../domain/daily.dart';
import '../domain/data_check.dart';
import '../domain/more.dart';
import '../domain/progress.dart';
import '../domain/result.dart';
import '../domain/review.dart';
import '../domain/steps.dart';
import '../domain/support.dart';
import '../domain/util.dart';
import 'ai_client.dart';
import 'alarms.dart';
import 'photo.dart';
import 'store.dart';
import 'updater.dart';

/// 알림 설정.
typedef AlarmSetting = ({bool on, int hour, int minute, AlarmWhen when});

/// 공공데이터 목록의 상태: 아직 연결하지 않음, 찾는 중, 받지 못함, 받음.
enum BenefitsState { none, looking, failed, ready }

/// 앱에서 함께 쓰는 상태. 고른 답과 진행 상황은 이용자의 기기에만 저장합니다.
/// AI 점검을 이용자가 직접 고를 때만 [aiRequest]의 내용을 보냅니다.
class AppState extends ChangeNotifier {
  AppState(Catalog catalog, {DateTime Function()? clock, Future<bool> Function(Uri uri)? open, this.askAi, this.store, this.alarms = const NoAlarms(), this.fixedDay = false, this.demo = false, this.fetchUpdate, this.fetchBenefits, this.pickPhoto = pickFromAlbum})
      : _catalog = catalog,
        clock = clock ?? DateTime.now,
        _open = open ?? ((uri) => launchUrl(uri, mode: LaunchMode.externalApplication)) {
    _loadData();
    _load();
  }

  Catalog _catalog;
  Catalog get catalog => _catalog;

  /// 새 자료를 받아 오는 방법. 없으면 앱에 든 자료만 씁니다.
  final FetchUpdate? fetchUpdate;

  /// 공공데이터 목록을 받아 오는 방법. 없으면 연결하지 않은 것으로 봅니다.
  final FetchUpdate? fetchBenefits;

  /// 받아 두었지만 아직 보여주지 않은 새 자료.
  Catalog? waiting;
  final DateTime Function() clock;
  final Future<bool> Function(Uri uri) _open;
  final Store? store;

  /// 사진첩에서 프로필 사진을 고르는 방법.
  final PickPhoto pickPhoto;
  final Alarms alarms;

  /// 시연용으로 날짜를 고정했는지. 이때는 알림을 예약하지 않습니다.
  final bool fixedDay;

  /// AI 점검 서버. 연결하지 않았으면 null이고 규칙으로만 점검합니다.
  final AskAi? askAi;

  Answers answers = Answers();

  /// 고른 답으로 만든 결과. 조건을 다 고르기 전에는 없습니다.
  Result? result;

  /// 추천 점검. 조건이 바뀌면 규칙 점검으로 다시 만듭니다.
  Review? review;

  /// 담은 지원이 어디까지 왔는지. 담은 차례를 지킵니다.
  final _progress = <String, Progress>{};
  final _names = <String, String>{};
  final _todosDone = <String>{};

  /// 마이페이지에서 켜고 끈 분야.
  final fieldChoice = <String, bool>{};

  /// 메인화면을 리스트로 보는 중인지. 옆으로 넘겨서 바꿉니다.
  bool listView = false;

  /// 옆으로 넘겨 본 적이 있는지. 아직이면 메인화면 아래에 넘기는 방법을 적어 둡니다.
  bool swiped = false;

  /// 프로필 사진. 이 기기에만 저장합니다.
  Uint8List? photo;

  AlarmSetting alarm = (on: false, hour: 9, minute: 0, when: AlarmWhen.daily);

  DateTime get today => dateOnly(clock());

  // ── 몇 가지 더 ──

  /// "몇 가지 더"의 답. 저장하지 않으므로 앱을 껐다 켜면 비어 있습니다.
  MoreAnswers more = const {};

  /// 추천 순서 다음의 팝업을 이미 보여줬는지.
  bool moreShown = false;

  Map<String, Json> get _youthData => {for (final s in catalog.youth) 'a${s['id']}': s};

  /// 이 사람에게 남은 지원에 필요한 질문.
  List<MoreQuestion> get moreQuestions {
    final ids = {for (final x in result!.supports) x.id};
    return moreQuestionsFor([for (final MapEntry(:key, :value) in _asked.entries) if (ids.contains(key)) value]);
  }

  /// "몇 가지 더"에서 물어볼 지원. 나이를 늘려 주는 특별한 경우에만 되는 것(ageAsk)은 질문을 늘리지 않고 그 지원의 화면에서만 확인하게 합니다.
  Map<String, Json> get _asked => {
        for (final MapEntry(:key, :value) in _youthData.entries)
          if (value['ageAsk'] == null || answers.age! <= ((value['age'] as List)[1] as int)) key: value,
      };

  /// 답한 뒤 지원마다의 결과. 아직 답하지 않았으면 비어 있습니다.
  List<MoreOutcome> get moreResults => more.isEmpty ? const [] : moreOutcomes(result!.supports, _asked, more);

  void answerMore(MoreAnswers answers) {
    more = answers;
    apply();
  }

  void apply() {
    result = Result(answers, catalog, clock(), more: more, keep: _progress.keys);
    _byAi = null;
    review = _byRules();
    notifyListeners();
  }

  /// 앱을 켜 둔 채 날이 바뀌었으면 오늘 날짜로 다시 계산합니다.
  void refreshDay() {
    if (result != null && result!.today != today) apply();
    unawaited(lookForUpdate());
  }

  // ── 새 자료 ──

  /// 전에 받아 둔 자료가 앱에 든 것보다 새것이면 그것으로 시작합니다.
  void _loadData() {
    try {
      final saved = store?.readData();
      if (saved != null && isNewer(saved['version'], _catalog.version) && checkUpdate(saved).isEmpty) _catalog = Catalog.fromUpdate(saved);
    } on Object catch (e) {
      debugPrint('받아 둔 자료를 읽지 못함: $e');
    }
  }

  // ── 공공데이터에서 찾은 혜택 ──

  BenefitsState benefitsState = BenefitsState.none;
  List<Benefit> _benefits = const [];

  /// 목록을 만든 날.
  DateTime? benefitsDay;

  /// 내 답과 어긋나지 않는 혜택. 이 기기에서 고르고, 답은 보내지 않습니다.
  List<BenefitMatch> get benefits => result == null ? const [] : matchBenefits(_benefits, answers, today);

  Future<void> lookForBenefits() async {
    if (fetchBenefits == null || benefitsState == BenefitsState.looking) return;
    void set(BenefitsState s) {
      benefitsState = s;
      super.notifyListeners(); // 저장할 것은 바뀌지 않았으므로 화면만
    }

    set(BenefitsState.looking);
    final file = await fetchBenefits!(), found = readBenefits(file);
    if (found == null) return set(BenefitsState.failed);
    _benefits = found;
    benefitsDay = DateTime.tryParse('${file!['updatedAt']}');
    set(found.isEmpty ? BenefitsState.none : BenefitsState.ready); // 빈 목록은 아직 연결하지 않은 것
  }

  DateTime? _looked;

  /// 새 자료가 있는지 봅니다. 하루에 두 번까지만 묻고, 잘못된 자료는 쓰지 않습니다.
  Future<void> lookForUpdate() async {
    final now = clock();
    if (fetchUpdate == null || (_looked != null && now.difference(_looked!).inHours.abs() < 12)) return;
    _looked = now;
    final data = await fetchUpdate!();
    if (data == null) {
      _looked = null; // 받지 못했으면 다음에 앱을 열 때 다시
      return;
    }
    try {
      final problems = checkUpdate(data);
      if (problems.isNotEmpty) return debugPrint('새 자료를 쓰지 않음: ${problems.first}');
      if (!isNewer(data['version'], _catalog.version)) return;
      final next = Catalog.fromUpdate(data);
      if (result != null) Result(answers, next, clock()).rank; // 이 자료로 결과를 만들 수 있는지 먼저 해 봅니다.
      waiting = next;
      await store?.writeData(data);
      notifyListeners();
    } on Object catch (e) {
      debugPrint('새 자료를 읽지 못함: $e');
    }
  }

  /// 받아 둔 새 자료로 바꿉니다.
  void useUpdate() {
    if (waiting == null) return;
    _catalog = waiting!;
    waiting = null;
    result == null ? notifyListeners() : apply();
  }

  /// 새 자료에서 내 조건에 맞는 새 지원의 수.
  int get waitingCount {
    final next = waiting;
    if (next == null || result == null) return 0;
    final old = {for (final s in _catalog.youth) 'a${s['id']}', for (final s in _catalog.senior) 's${s['id']}'};
    return Result(answers, next, clock()).now.where((x) => dataKey(x).isNotEmpty && !old.contains(dataKey(x))).length;
  }

  /// 최근 [days]일 안에 바뀐 것. [after]를 넘기면 그 단계가 된 뒤에 바뀐 것만 찾습니다.
  /// 담은 날과 자료가 바뀐 날이 같으면 날짜로는 앞뒤를 알 수 없어서, 담을 때의 자료 버전과 견줍니다.
  List<String> changesOf(Support x, {int days = 14, Progress? after}) {
    bool later(News n) => after == null || (n.version != null && after.data != null ? isNewer(n.version!, after.data!) : n.date.isAfter(after.since));
    return {
      for (final n in catalog.news)
        if (daysBetween(n.date, today) case final ago when ago >= 0 && ago <= days && later(n)) ...?n.changed[dataKey(x)],
    }.toList();
  }

  /// 자료를 확인한 날과, 그 뒤에 고쳤으면 고친 날.
  String checkedText(Support x) {
    final day = catalog.checkedAt, fixed = [for (final n in catalog.news) if ((n.changed.containsKey(dataKey(x)) || n.added.contains(dataKey(x))) && n.date.isAfter(day)) n.date];
    if (fixed.isEmpty) return '${day.year}년 ${day.month}월 ${day.day}일에 확인한 내용이에요.';
    final last = fixed.reduce((a, b) => a.isAfter(b) ? a : b);
    return '${day.year}년 ${day.month}월 ${day.day}일에 확인하고 ${last.month}월 ${last.day}일에 고친 내용이에요.';
  }

  /// 시연용 주소로 열었는지. 이때는 예시 인물을 고르고, 아무것도 저장하지 않습니다.
  final bool demo;

  /// [index]의 예시 인물로. null이면 아무것도 고르지 않은 처음부터.
  void useExample(int? index) {
    answers = index == null ? Answers() : examples[index].$2();
    result = null;
    review = null;
    _progress.clear();
    _names.clear();
    more = const {};
    moreShown = false;
    _todosDone.clear();
    fieldChoice.clear();
    listView = false;
  }

  // ── 진행 상황 ──

  Progress? progressOf(Support x) => _progress[x.id];

  List<(Support, Progress)> _where(bool Function(Stage) test) {
    final byId = {for (final x in result!.supports) x.id: x};
    return [for (final MapEntry(:key, :value) in _progress.entries) if (test(value.stage) && byId[key] != null) (byId[key]!, value)];
  }

  /// 진행 중인 지원을 할 일 차례로.
  List<(Support, Progress)> get active => planOrder(_where((s) => s.active));
  List<(Support, Progress)> get later => _where((s) => s == Stage.later);
  List<(Support, Progress)> get received => _where((s) => s == Stage.done);

  /// 진행 중이었는데 조건이나 날짜, 자료가 바뀌어 지금 목록에 없는 지원. 이름은 담을 때 적어 둔 것입니다.
  List<({String id, String name, Progress progress})> get hidden {
    final ids = {for (final x in result!.supports) x.id};
    return [for (final MapEntry(:key, :value) in _progress.entries) if (value.stage.active && !ids.contains(key)) (id: key, name: _names[key] ?? '이름을 알 수 없는 지원', progress: value)];
  }

  /// 목록에서 빠져도 무엇이었는지 알 수 있게 진행 중인 지원의 이름을 적어 둡니다.
  void _keepNames() {
    _names.removeWhere((id, _) => !_progress.containsKey(id));
    for (final x in result?.supports ?? const <Support>[]) {
      if (_progress.containsKey(x.id)) _names[x.id] = x.name;
    }
  }

  /// 오늘 물어볼 것.
  CheckKind? questionFor(Support x) => switch (_progress[x.id]) { null => null, final p => questionOf(x, p, result!.today) };
  List<(Support, Progress)> get questions => [for (final e in [...active, ...later]) if (questionFor(e.$1) != null) e];

  /// 진행 중인 것이 없을 때의 오늘의 추천.
  DailyPick? get todayPick => dailyPick(result!, skip: _progress.keys.toSet());

  bool isGot(Support x) => _progress[x.id]?.stage == Stage.done;
  bool isPicked(Support x) => _progress[x.id]?.stage.active ?? false;

  /// 담기만 했고 아직 신청을 시작하지 않아서, 그냥 빼도 되는지.
  bool canDrop(Support x) => _progress[x.id]?.stage == Stage.picked;

  /// 단계를 옮깁니다. [on]은 결과 발표일이나 서류 기한.
  void move(Support x, Stage stage, {DateTime? on}) {
    _progress[x.id] = Progress(stage, since: today, on: on, data: catalog.version);
    notifyListeners();
  }

  void remove(Support x) => removeId(x.id);
  void removeId(String id) {
    _progress.remove(id);
    notifyListeners();
  }

  /// 지운 것을 되돌립니다.
  void restore(Support x, Progress p) => _update(x, p);
  void restoreId(String id, String name, Progress p) {
    _progress[id] = p;
    _names[id] = name;
    notifyListeners();
  }

  void _update(Support x, Progress p) => restoreId(x.id, x.name, p);

  void setDate(Support x, DateTime? on) => _update(x, _progress[x.id]!.withDate(on));
  void setAsked(Support x, bool asked) => _update(x, _progress[x.id]!.copyWith(asked: asked));

  /// "아직이에요". 다음에 물어볼 날까지 묻지 않습니다.
  void notYet(Support x) => _update(x, _progress[x.id]!.copyWith(seen: today));

  void pick(Support x, bool on) => on ? move(x, Stage.picked) : remove(x);

  /// 고른 것만 담아 둡니다. 이미 신청을 시작한 것은 건드리지 않습니다.
  void setPicked(Iterable<String> ids) {
    final wanted = ids.toSet();
    _progress.removeWhere((id, p) => p.stage == Stage.picked && !wanted.contains(id));
    for (final id in wanted) {
      _progress.putIfAbsent(id, () => Progress(Stage.picked, since: today, data: catalog.version));
    }
    notifyListeners();
  }

  // ── AI 점검 ──

  /// AI에게 점검을 받습니다. 답이 없거나 늦거나 검사를 통과하지 못하면 false이고, 규칙 점검이 그대로 남습니다.
  Future<bool> reviewWithAi() async {
    final r = result!;
    Object? answer;
    try {
      // "몇 가지 더"의 답은 보내지 않기로 했으므로, 답을 반영하기 전의 결과로 묻습니다.
      answer = await askAi?.call(aiRequest(more.isEmpty ? r : Result(answers, catalog, clock()))).timeout(aiTimeout);
    } on Object catch (_) {
      answer = null; // 연결 실패, 시간 초과, 읽을 수 없는 답
    }
    final checked = reviewByAi(r, answer);
    // 기다리는 동안 조건을 바꿨으면 옛 답은 쓰지 않습니다.
    if (checked == null || !identical(r, result)) return false;
    _byAi = checked;
    review = checked;
    notifyListeners();
    return true;
  }

  /// AI가 고른 것. 마음에 들지 않으면 앱이 고른 순서로 바꿔 보고, 다시 돌아올 수도 있습니다.
  Review? _byAi;
  bool get hasAiReview => _byAi != null;
  void showAiReview(bool on) {
    review = on && _byAi != null ? _byAi : _byRules();
    notifyListeners();
  }

  Review _byRules() => reviewByRules(result!, skip: {for (final e in _progress.entries) if (e.value.stage == Stage.done) e.key});

  /// 고른 내용을 어떻게 다루는지. 내 조건과 마이페이지에 적습니다.
  String get privacy => askAi == null ? '고른 내용은 이 기기에만 저장하고 보내지 않아요.' : '고른 내용은 이 기기에만 저장해요. AI에게 물어볼 때만 나이대, 구, 지원 목록을 보내요.';

  // 할 일은 이사 단계마다 따로 셉니다.
  String _todoKey(int i) => '${result?.stage}-$i';
  bool isDone(int i) => _todosDone.contains(_todoKey(i));
  void setDone(int i, bool on) {
    on ? _todosDone.add(_todoKey(i)) : _todosDone.remove(_todoKey(i));
    notifyListeners();
  }

  void showField(String field, bool on) {
    fieldChoice[field] = on;
    notifyListeners();
  }

  void setListView(bool on) {
    listView = on;
    swiped = true;
    notifyListeners();
  }

  /// 사진을 골라 넣습니다. 고르지 않고 닫아도 true, 열 수 없는 사진이면 false.
  Future<bool> choosePhoto() async {
    try {
      final picked = await pickPhoto();
      if (picked != null) _setPhoto(picked);
      return true;
    } on Object catch (e) {
      debugPrint('사진을 열지 못함: $e');
      return false;
    }
  }

  void removePhoto() => _setPhoto(null);

  void _setPhoto(Uint8List? png) {
    photo = png;
    notifyListeners();
    // 저장할 자리가 모자라면 앱을 켜 둔 동안만 보입니다.
    unawaited(store?.writePhoto(png).catchError((Object e) => debugPrint('사진을 저장하지 못함: $e')));
  }

  /// 브라우저나 전화 앱을 엽니다. 열지 못하면 false.
  Future<bool> openUri(String uri) async {
    try {
      return await _open(Uri.parse(uri));
    } on Exception {
      return false;
    }
  }

  // ── 알림 ──

  /// 알림을 켜고 끕니다. 폰에서 허락하지 않으면 false.
  Future<bool> setAlarm({bool? on, int? hour, int? minute, AlarmWhen? when}) async {
    if (on == true && !alarm.on && !await alarms.askPermission()) return false;
    alarm = (on: on ?? alarm.on, hour: hour ?? alarm.hour, minute: minute ?? alarm.minute, when: when ?? alarm.when);
    notifyListeners();
    return true;
  }

  /// 오늘부터 [days]일 동안 보낼 메시지. 그동안 아무것도 누르지 않았을 때를 셈한 것입니다.
  List<DayMessage> upcoming(int days) => [
        for (var i = 0; i < days; i++) ?messageOn(addDays(today, i).add(Duration(hours: alarm.hour)), answers, catalog, _progress, alarm.when, more: more),
      ];

  // ── 저장 ──

  void _load() {
    try {
      final j = store?.read();
      if (j == null) return;
      final saved = Answers.fromJson(j['answers']);
      if (firstMissing(saved) != null) return;
      (j['progress'] as Map).forEach((id, p) => _progress[id] = Progress.fromJson(p));
      _names.addAll((j['names'] as Map? ?? const {}).cast());
      _todosDone.addAll(strings(j['todos']));
      fieldChoice.addAll((j['fields'] as Map).cast());
      listView = j['list'];
      swiped = j['swiped'] ?? false;
      final a = j['alarm'];
      alarm = (on: a['on'], hour: a['hour'], minute: a['minute'], when: AlarmWhen.values.byName(a['when']));
      answers = saved;
      result = Result(answers, catalog, clock(), keep: _progress.keys);
      _byAi = null;
      review = _byRules();
      _keepNames();
      _plan();
    } on Object catch (e) {
      // 읽을 수 없으면 처음부터 시작합니다.
      debugPrint('저장한 내용을 읽지 못함: $e');
      _reset();
    }
    try {
      if (result != null) photo = store?.readPhoto();
    } on Object catch (e) {
      debugPrint('저장한 사진을 읽지 못함: $e');
    }
  }

  Json _toJson() => {
        'answers': answers.toJson(),
        'progress': {for (final e in _progress.entries) e.key: e.value.toJson()},
        'names': _names,
        'todos': [..._todosDone],
        'fields': fieldChoice,
        'list': listView,
        'swiped': swiped,
        'alarm': {'on': alarm.on, 'hour': alarm.hour, 'minute': alarm.minute, 'when': alarm.when.name},
      };

  void _reset() {
    answers = Answers();
    result = null;
    review = null;
    _progress.clear();
    _names.clear();
    more = const {};
    moreShown = false;
    _todosDone.clear();
    fieldChoice.clear();
    listView = false;
    swiped = false;
    photo = null;
    alarm = (on: false, hour: 9, minute: 0, when: AlarmWhen.daily);
  }

  /// 저장한 것과 맡겨 둔 알림을 모두 지웁니다. 화면은 부르는 쪽에서 시작 화면으로 돌립니다.
  Future<void> forget() async {
    _reset();
    await store?.clear();
    await alarms.replace(const [], hour: 0, minute: 0);
  }

  @override
  void notifyListeners() {
    _keepNames();
    super.notifyListeners();
    if (result == null) return;
    unawaited(store?.write(_toJson()));
    _plan();
  }

  bool _planning = false;
  Future<void> _lastPlan = Future.value();

  /// 앞으로 2주 치 알림을 다시 맡깁니다. 앱을 2주 동안 열지 않으면 알림도 멈춥니다.
  void _plan() {
    if (!alarms.supported || fixedDay || _planning) return;
    _planning = true;
    scheduleMicrotask(() {
      _planning = false;
      if (result == null) return;
      final a = alarm, messages = a.on ? upcoming(14) : const <DayMessage>[];
      _lastPlan = _lastPlan.then((_) => alarms.replace(messages, hour: a.hour, minute: a.minute)).catchError((Object e) => debugPrint('알림을 맡기지 못함: $e'));
    });
  }
}

class AppScope extends InheritedNotifier<AppState> {
  const AppScope({super.key, required AppState state, required super.child}) : super(notifier: state);

  static AppState of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<AppScope>()!.notifier!;

  /// 바뀌어도 다시 그리지 않고 한 번만 읽을 때.
  static AppState read(BuildContext context) => context.getInheritedWidgetOfExactType<AppScope>()!.notifier!;
}
