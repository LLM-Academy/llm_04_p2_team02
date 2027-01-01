// 한 접속 주소에서 1분 동안 받을 수를 정한다. 같은 와이파이를 쓰는 사람은 한 주소로 보이므로 너무 작게 잡지 않는다.
// 서버가 여러 개로 늘어나면 서버마다 따로 세므로, 완전히 막는 장치는 아니다.
export function createLimiter(max = 10, now = Date.now) {
  const visits = new Map();
  return (address) => {
    const since = now() - 60_000;
    // 1분이 지난 주소는 지워서 접속 기록을 남기지 않는다.
    for (const [key, times] of visits) if (times.at(-1) <= since) visits.delete(key);
    const recent = (visits.get(address) ?? []).filter((time) => time > since);
    if (recent.length >= max) return false;
    visits.set(address, [...recent, now()]);
    return true;
  };
}
