// 이 기기에 들어 있는 목소리로 읽어 준다. 글을 밖으로 보내지 않는다.
const engine = globalThis.speechSynthesis;
let turn = 0; // 새로 읽거나 멈추면 바뀐다. 옛 차례의 알림을 버리는 데 쓴다.

// "vi-VN"에 맞는 목소리. 필리핀어는 기기에 따라 fil이나 tl로 적혀 있다. 인터넷으로 글을 보내는 목소리보다 기기 안의 것을 먼저 고른다.
export function voiceFor(tag, voices = engine?.getVoices() ?? []) {
  const low = (v) => v.lang.toLowerCase().replace('_', '-').replace(/^tl\b/, 'fil'), want = tag.toLowerCase(), base = want.split('-')[0];
  const good = voices.filter((v) => low(v).split('-')[0] === base);
  const rank = (v) => (low(v) === want ? 0 : 2) + (v.localService ? 0 : 1);
  return good.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

// 목소리 목록은 늦게 올 수 있다.
export const voicesReady = () => new Promise((done) => {
  if (!engine || engine.getVoices().length) return done();
  engine.addEventListener('voiceschanged', () => done(), { once: true });
  setTimeout(done, 1000);
});

export function stop() {
  turn += 1;
  engine?.cancel();
}

// parts: [{ text, tag, on }]. 한 줄씩 읽고, 읽는 줄을 on(true)로 알린다. 길게 이어 읽으면 멈추는 브라우저가 있어 줄마다 나눈다.
export function speak(parts, { slow = false, ended }) {
  stop();
  const mine = turn;
  const next = (i) => {
    if (mine !== turn) return;
    if (i === parts.length) { ended(); return; }
    const { text, tag, on } = parts[i], say = new SpeechSynthesisUtterance(text);
    Object.assign(say, { lang: tag, voice: voiceFor(tag), rate: slow ? 0.7 : 0.95 });
    on?.(true);
    say.onend = say.onerror = () => { on?.(false); next(i + 1); };
    engine.speak(say);
  };
  next(0);
  return () => parts.forEach(({ on }) => on?.(false));
}
