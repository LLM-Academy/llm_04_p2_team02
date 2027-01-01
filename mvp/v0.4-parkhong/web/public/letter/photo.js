// 공문 사진을 기기 안에서 줄이고 개인정보를 가린다. 보내는 것은 화면에 보이는 그림 그대로라서, 가린 곳의 원래 글은 나가지 않는다.
// 새로 그린 그림이라 사진에 붙어 있던 찍은 곳과 시각도 빠진다.
import { h, icon } from '../ui/dom.js';
import { KINDS } from './find.js';
import { KIND_NAMES, TOLD } from './found.js';
import { lookFor } from './look.js';
import { BLURRY, sharpness } from './sheet.js';

const LONG = 1800; // 긴 쪽의 점 수. 작은 글씨도 읽히면서 보내기에 크지 않은 크기
const MOST = 1_000_000; // 한 장의 가장 큰 크기(바이트). 세 장을 보내도 서버가 받을 수 있게
const BRUSH = 0.04; // 가리는 붓의 굵기. 사진 폭에 견준 값

export async function loadPhoto(file) {
  const picture = await createImageBitmap(file); // 세워 찍은 방향은 브라우저가 맞춘다
  const scale = Math.min(1, LONG / Math.max(picture.width, picture.height));
  const canvas = h('canvas', { role: 'img', 'aria-label': '고른 사진', width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
  // found: 기기가 찾은 곳들, shown: 그 가운데 다시 보이게 한 종류, looking: 찾는 중인지(wait, done, none, fail)
  const photo = { canvas, picture, marks: [], found: [], shown: new Set(), looking: 'wait', tell: () => {} };
  paint(photo);
  // 가리기 전에 잰다. 까만 칠의 가장자리는 늘 또렷하다.
  photo.blurry = sharpness(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)) < BLURRY;
  lookFor(picture).then((found) => Object.assign(photo, { found: found ?? [], looking: found ? 'done' : 'none' }), (error) => {
    console.error('개인정보 찾기:', error?.message ?? error);
    photo.looking = 'fail';
  }).then(() => { paint(photo); photo.tell(); });
  return photo;
}

// 사진을 그리고 그 위에 가린 곳을 까맣게 칠한다.
function paint({ canvas, picture, marks, found, shown }) {
  const { width, height } = canvas, pen = canvas.getContext('2d');
  pen.drawImage(picture, 0, 0, width, height);
  pen.fillStyle = '#000';
  for (const { kind, boxes } of found) {
    if (!shown.has(kind)) for (const b of boxes) pen.fillRect(b.x0 * width, b.y0 * height, (b.x1 - b.x0) * width, (b.y1 - b.y0) * height);
  }
  for (const mark of marks) {
    if (mark.top) pen.fillRect(0, 0, width, height * mark.top);
    else stroke(pen, mark, width, height);
  }
}

function stroke(pen, points, width, height) {
  Object.assign(pen, { lineWidth: width * BRUSH, lineCap: 'round', lineJoin: 'round', strokeStyle: '#000' });
  pen.beginPath();
  for (const [x, y] of points) pen.lineTo(x * width, y * height);
  // 한 번 톡 누른 곳도 칠해지게
  if (points.length === 1) pen.lineTo(points[0][0] * width + 0.1, points[0][1] * height);
  pen.stroke();
}

// 손가락이나 마우스로 문질러 가리는 칸. changed는 가린 곳이 바뀔 때마다 부른다.
export function photoBox(photo, { at, lang, remove, changed, blurText }) {
  const { canvas, marks } = photo;
  const redo = () => { paint(photo); undo.disabled = clear.disabled = marks.length === 0; changed(); };
  const button = (text, work) => h('button', { type: 'button', class: 'pill-button', onclick: work }, text);
  const undo = button('되돌리기', () => { marks.pop(); redo(); });
  const clear = button('문지른 것 지우기', () => { marks.length = 0; redo(); });
  const top = button('윗부분 가리기', () => { const before = marks.findLast((m) => m.top)?.top ?? 0; marks.push({ top: Math.min(1, before + 0.1) }); redo(); });
  undo.disabled = clear.disabled = marks.length === 0;

  // 찾은 것을 종류마다 단추로 보여준다. 누르면 다시 보이고, 한 번 더 누르면 가려진다.
  const told = h('div', { class: 'found', role: 'status' }), kinds = h('div', { class: 'picks' });
  const tell = () => {
    const { looking, found, shown } = photo, count = new Map(KINDS.map((kind) => [kind, found.filter((f) => f.kind === kind).length]).filter(([, n]) => n)), names = KIND_NAMES[lang];
    const key = looking === 'done' && !found.length ? 'zero' : looking;
    told.className = `found tip${key === 'wait' || key === 'done' ? '' : ' strong'}`;
    told.replaceChildren(...[...new Set([lang, 'ko'])].map((code) => h(code === lang ? 'span' : 'small', { lang: code, class: code !== lang && 'ko' }, TOLD[code][key])));
    kinds.replaceChildren(...[...count].map(([kind, n]) => h('button', { type: 'button', 'aria-pressed': String(!shown.has(kind)), 'data-kind': kind, onclick: () => {
      if (!shown.delete(kind)) shown.add(kind);
      redo();
      tell();
      kinds.querySelector(`[data-kind="${kind}"]`).focus({ preventScroll: true });
    } }, icon(shown.has(kind) ? 'plus' : 'check'), `${names[kind]} ${n}`)));
  };
  photo.tell = () => { tell(); changed(); };
  tell();

  let line = null;
  const place = ({ clientX, clientY }) => {
    const { left, top: up, width, height } = canvas.getBoundingClientRect();
    return [(clientX - left) / width, (clientY - up) / height];
  };
  canvas.onpointerdown = (event) => {
    if (!event.isPrimary || event.button) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    line = [place(event)];
    marks.push(line);
    redo();
  };
  canvas.onpointermove = (event) => {
    if (!line || !event.isPrimary) return;
    line.push(place(event));
    paint(photo);
  };
  canvas.onpointerup = canvas.onpointercancel = () => { line = null; };

  return h('div', { class: 'photo' },
    h('div', { class: 'photo-head' }, h('b', {}, `${at}장째`), h('button', { type: 'button', class: 'danger', onclick: remove }, '이 사진 빼기')),
    photo.blurry && h('p', { class: 'box warn blurry', role: 'status' }, blurText),
    told, kinds, canvas, h('div', { class: 'photo-tools' }, undo, top, clear));
}

// 보낼 그림. base64로 적은 JPEG. 너무 크면 조금씩 더 줄인다.
export async function toSend({ canvas }) {
  for (const quality of [0.85, 0.7, 0.55, 0.4]) {
    const blob = await new Promise((done) => { canvas.toBlob(done, 'image/jpeg', quality); });
    if (blob.size > MOST && quality > 0.4) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  }
  return null;
}

export const photoButton = (name, text, { camera = false, onpick }) => h('label', { class: 'photo-button' },
  h('input', { type: 'file', class: 'hidden', accept: 'image/*', capture: camera && 'environment', multiple: !camera, onchange: (event) => { onpick([...event.target.files]); event.target.value = ''; } }),
  h('span', { class: 'glyph' }, icon(name)), h('span', {}, text));
