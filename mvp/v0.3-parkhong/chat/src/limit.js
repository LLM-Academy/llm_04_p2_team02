// 한 접속 주소에서 1분 동안 할 수 있는 새 질문 수를 제한한다. 무료 한도(1분 15번)를 한 곳에서 다 쓰지 않게 한다.
// 같은 와이파이를 쓰는 사람들은 한 주소로 보이므로 너무 작게 잡지 않는다.
export const PER_MINUTE = 10;
const WINDOW_MS = 60_000;

export function createLimiter(max = PER_MINUTE, now = Date.now) {
  const visits = new Map();
  return (address) => {
    const since = now() - WINDOW_MS;
    // 1분이 지난 주소는 지워서 접속 기록을 남기지 않는다.
    for (const [key, times] of visits) if (times.at(-1) <= since) visits.delete(key);
    const recent = (visits.get(address) ?? []).filter((time) => time > since);
    if (recent.length >= max) return false;
    visits.set(address, [...recent, now()]);
    return true;
  };
}
