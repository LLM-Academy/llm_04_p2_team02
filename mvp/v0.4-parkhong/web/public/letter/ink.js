// 사진에서 글자만 남긴다. 그늘은 둘레 밝기와 견주어 없애고, 표의 선처럼 크게 이어진 것은 지운다.
// 표의 선이 있으면 글자 읽기가 표를 통째로 건너뛴다. 공문의 이름과 주소는 대개 표 안에 있어서 꼭 필요하다.
const AROUND = 1 / 50; // 둘레 밝기를 재는 거리. 폭에 견준 값
const DARK = 0.85; // 둘레보다 이만큼 어두우면 글자로 본다
const BIG = 0.12; // 이보다 길게 이어진 것은 글자가 아니다

// { data, width, height }(RGBA) → 같은 모양의 흑백 그림
export function inkOnly({ data, width, height }) {
  const n = width * height, row = width + 1, gray = new Uint8Array(n), sum = new Uint32Array(row * (height + 1));
  for (let i = 0; i < n; i += 1) gray[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0, line = 0; x < width; x += 1) {
      line += gray[y * width + x];
      sum[(y + 1) * row + x + 1] = sum[y * row + x + 1] + line;
    }
  }
  const r = Math.round(width * AROUND), ink = new Uint8Array(n); // 0 종이, 1 글자, 2 글자(살펴봄)
  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - r), y1 = Math.min(height, y + r + 1);
    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - r), x1 = Math.min(width, x + r + 1);
      const around = sum[y1 * row + x1] - sum[y0 * row + x1] - sum[y1 * row + x0] + sum[y0 * row + x0];
      if (gray[y * width + x] * (x1 - x0) * (y1 - y0) < around * DARK) ink[y * width + x] = 1;
    }
  }
  const joined = new Int32Array(n), big = width * BIG;
  for (let i = 0; i < n; i += 1) {
    if (ink[i] !== 1) continue;
    let end = 1, x0 = width, x1 = 0, y0 = height, y1 = 0;
    joined[0] = i;
    ink[i] = 2;
    for (let at = 0; at < end; at += 1) {
      const x = joined[at] % width, y = (joined[at] - x) / width;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny += 1) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx += 1) {
          const next = ny * width + nx;
          if (ink[next] === 1) { ink[next] = 2; joined[end] = next; end += 1; }
        }
      }
    }
    if (x1 - x0 > big || y1 - y0 > big) for (let at = 0; at < end; at += 1) ink[joined[at]] = 0;
  }
  const out = new Uint8ClampedArray(n * 4).fill(255);
  for (let i = 0; i < n; i += 1) if (ink[i]) out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 0;
  return { data: out, width, height };
}
