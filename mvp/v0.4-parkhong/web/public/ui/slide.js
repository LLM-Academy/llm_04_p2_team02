// 타일 메인화면과 리스트를 옆으로 넘긴다. 손가락이나 마우스로 끌거나, 노트북 터치패드를 두 손가락으로 밀거나, 화살표 키를 누른다. 버튼으로도 갈 수 있다.
// 끄는 동안에는 옆 화면(holder)을 함께 보여주고, 다 넘기면 app.js가 그 화면을 새로 연다. (app/lib/ui/home/main_page.dart의 PageView를 옮김)
import { h } from './dom.js';

const START = 10; // 이만큼 움직여야 끄는 것으로 본다. 그 전에는 누르기다.
const GLIDE = 240; // 놓은 뒤 미끄러지는 시간. style.css의 .gliding과 같다.

const PUSH = 60; // 터치패드를 이만큼 밀면 넘어간다.
const REST = 160; // 터치패드가 이만큼 조용하면 밀기가 끝난 것으로 본다.

// 놓았을 때 넘어갈지. 화면의 4분의 1을 넘게 끌었거나 빠르게 튕겼을 때. 되돌리는 쪽으로 튕기면 넘기지 않는다.
export const turnsOver = (moved, width, speed) => speed > -0.3 && (moved > width / 4 || (speed > 0.4 && moved > START));

// 지금 화면에서 dx만큼 끌면 나올 화면. 리스트는 메인화면의 오른쪽에 있다.
export const sideOf = (step, dx) => (step === 'home' && dx < 0 ? 'list' : step === 'list' && dx > 0 ? 'home' : null);

// 터치패드의 한 번 밀기를 모은다. 옆으로 충분히 밀었을 때 한 번만 갈 쪽(dx)을 돌려주고, 나머지는 0이다.
export function makePush() {
  let sum = 0, last = -Infinity, done = false;
  return ({ x, y, at }) => {
    if (at - last > REST) [sum, done] = [0, false];
    last = at;
    if (done || Math.abs(x) <= Math.abs(y) * 1.2) return 0;
    sum += x;
    if (Math.abs(sum) < PUSH) return 0;
    done = true; // 손을 뗀 뒤에도 이어지는 움직임으로 또 넘기지 않는다
    return -sum;
  };
}

// 아래에 있는 점 두 개와 밀어도 된다는 말. 넘기는 버튼이 따로 있어서 화면 읽기에서는 건너뛴다.
export const turnDots = (step) => h('div', { class: 'turn-dots', 'aria-hidden': 'true' }, ['home', 'list'].map((name) => h('i', { class: name === step ? 'on' : '' })),
  h('span', {}, step === 'home' ? '옆으로 밀면 리스트' : '옆으로 밀면 타일'));

// step(): 지금 화면의 이름, make(이름, holder): 옆 화면을 holder에 그리기, arrive(이름): 그 화면으로 가기
export function makeSlider(root, { step, make, arrive }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let drag = null; // 끄는 중인 손가락이나 마우스 { id, x, y, to, trail }. to가 없으면 아직 누르기인지 끌기인지 모른다.
  const busy = () => root.classList.contains('gliding');
  const put = (px) => root.style.setProperty('--slide', `${px}px`);

  function bring(to) {
    const holder = h('div', { class: 'slide-next', inert: true });
    holder.style.setProperty('--from', to === 'list' ? '100%' : '-100%');
    root.append(holder);
    make(to, holder);
    put(0);
    root.classList.add('sliding');
  }

  // 놓은 자리에서 끝까지 넘기거나 제자리로 돌려보낸다.
  function glide(to, over) {
    root.classList.add('gliding');
    put(over ? root.clientWidth * (to === 'list' ? -1 : 1) : 0);
    setTimeout(() => {
      if (!busy()) return; // 그 사이에 화면이 바뀌었으면 그만둔다
      if (over) arrive(to); // 새 화면을 그릴 때 clear를 부른다
      else {
        root.querySelector('.slide-next').remove();
        clear();
      }
    }, still.matches ? 0 : GLIDE);
  }

  function clear() {
    root.classList.remove('sliding', 'gliding');
    root.style.removeProperty('--slide');
    drag = null;
  }

  function slideTo(to) {
    if (busy() || drag?.to) return;
    drag = null;
    bring(to);
    root.getBoundingClientRect(); // 처음 자리를 먼저 그려야 거기서부터 미끄러진다
    glide(to, true);
  }

  root.addEventListener('pointerdown', (event) => {
    if (drag?.to || busy()) return;
    drag = ['home', 'list'].includes(step()) && event.isPrimary && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY, to: null, trail: [] } : null;
  });

  root.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.to) {
      if (event.buttons === 0) drag = null; // 화면 밖에서 놓고 돌아옴
      if (!drag || Math.hypot(dx, dy) < START) return;
      const to = Math.abs(dx) > Math.abs(dy) * 1.2 ? sideOf(step(), dx) : null;
      if (!to) {
        drag = null; // 위아래로 내려 보는 중이거나, 그쪽에는 화면이 없음
        return;
      }
      drag.to = to;
      drag.x = event.clientX;
      root.setPointerCapture(event.pointerId);
      getSelection().removeAllRanges();
      bring(to);
      drag.trail = [{ moved: 0, at: event.timeStamp }]; // 짧게 튕기면 움직임이 한 번만 올 수 있어, 시작한 때부터 잰다
      return;
    }
    const way = drag.to === 'list' ? -1 : 1, moved = Math.min(root.clientWidth, Math.max(0, dx * way));
    drag.trail = [...drag.trail.filter(({ at }) => event.timeStamp - at < 100), { moved, at: event.timeStamp }];
    put(moved * way);
  });

  function drop(event, canceled) {
    if (!drag || event.pointerId !== drag.id) return;
    const { to, trail } = drag;
    drag = null;
    if (!to) return;
    const first = trail[0], last = trail.at(-1);
    const late = last && event.timeStamp - last.at > 100; // 멈췄다가 놓으면 튕긴 것이 아니다
    const speed = !last || late || last.at === first.at ? 0 : (last.moved - first.moved) / (last.at - first.at);
    // 끌기를 마치며 나오는 클릭으로 타일이 눌리지 않게 한다.
    const stop = (click) => { click.preventDefault(); click.stopPropagation(); };
    addEventListener('click', stop, { capture: true });
    setTimeout(() => removeEventListener('click', stop, { capture: true }), 50);
    glide(to, !canceled && turnsOver(last?.moved ?? 0, root.clientWidth, speed));
  }
  root.addEventListener('pointerup', (event) => drop(event, false));
  root.addEventListener('pointercancel', (event) => drop(event, true));
  // 그림이나 링크를 끌어다 놓는 브라우저의 기능이 먼저 나오지 않게 한다.
  root.addEventListener('dragstart', (event) => { if (['home', 'list'].includes(step())) event.preventDefault(); });

  const push = makePush();
  root.addEventListener('wheel', (event) => {
    if (event.ctrlKey || !['home', 'list'].includes(step())) return; // Ctrl은 화면 키우기
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.2) event.preventDefault(); // 브라우저의 뒤로 가기가 함께 되지 않게
    const size = event.deltaMode === 1 ? 16 : 1;
    const dx = push({ x: event.deltaX * size, y: event.deltaY * size, at: event.timeStamp }), to = dx && sideOf(step(), dx);
    if (to) slideTo(to);
  }, { passive: false });

  document.addEventListener('keydown', (event) => {
    const { key, target } = event, dx = { ArrowRight: -1, ArrowLeft: 1 }[key];
    if (!dx || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return; // Alt+←는 브라우저의 뒤로 가기
    if (target.matches?.('select, textarea, input:not([type="checkbox"])')) return;
    const to = sideOf(step(), dx);
    if (!to) return;
    event.preventDefault();
    slideTo(to);
  });

  return { slideTo, clear };
}
