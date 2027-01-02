// 사진을 기기 안에서 읽어 개인정보로 보이는 곳을 찾는다. 사진도 읽은 글도 기기 밖으로 나가지 않고, 저장하지 않는다.
// 글자 읽기는 공개 프로그램 Tesseract(ocr 폴더, 약 5.7MB)를 쓴다. 사진을 골랐을 때 한 번만 받는다.
import { findPrivate } from './find.js';
import { inkOnly } from './ink.js';

const LONG = 1800; // 읽을 그림의 긴 쪽
const WAIT = 40_000; // 이보다 오래 걸리면 그만두고 직접 가리게 한다

let ready = null, queue = Promise.resolve(), waiting = 0;

async function start() {
  const { default: Tesseract } = await import('./ocr/tesseract.esm.min.js');
  const at = (name) => new URL(`./ocr/${name}`, import.meta.url).href;
  const worker = await Tesseract.createWorker('kor', 1, {
    workerPath: at('worker.min.js'), corePath: at('core.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none',
  });
  await worker.setParameters({ tessedit_pageseg_mode: '4' }); // 위에서 아래로 줄마다 읽기
  return worker;
}

function stopWorker() {
  ready?.then((worker) => worker.terminate()).catch(() => {});
  ready = null;
}

async function read(picture) {
  const scale = Math.min(1, LONG / Math.max(picture.width, picture.height)), canvas = document.createElement('canvas');
  const width = canvas.width = Math.round(picture.width * scale), height = canvas.height = Math.round(picture.height * scale), pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(picture, 0, 0, width, height);
  const { data } = inkOnly(pen.getImageData(0, 0, width, height));
  pen.putImageData(new ImageData(data, width, height), 0, 0);
  ready ??= start();
  const { data: got } = await (await ready).recognize(canvas, {}, { text: false, blocks: true });
  return (got.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).map((line) => line.words.map(({ text, bbox }) => (
    { text, x0: bbox.x0 / width, x1: bbox.x1 / width, y0: bbox.y0 / height, y1: bbox.y1 / height, ratio: width / height })));
}

// 찾은 곳들 [{ kind, boxes }]. 글자를 거의 읽지 못했으면(돌아간 사진, 흐린 사진) null.
export function lookFor(picture) {
  waiting += 1;
  const mine = queue.then(async () => {
    let timer;
    try {
      const lines = await Promise.race([read(picture), new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('오래 걸림')), WAIT); })]);
      const letters = lines.flat().reduce((n, { text }) => n + (text.match(/[가-힣]/g)?.length ?? 0), 0);
      return letters < 15 ? null : findPrivate(lines);
    } catch (error) {
      stopWorker();
      throw error;
    } finally {
      clearTimeout(timer);
      waiting -= 1;
      if (!waiting) stopWorker(); // 다 읽었으면 휴대폰의 기억 자리를 비운다.
    }
  });
  queue = mine.catch(() => {});
  return mine;
}
