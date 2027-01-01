// 지원 자료를 받아 규칙이 쓰는 모양으로 만든다. 한 번 받으면 다시 받지 않는다.
import { makeCatalog } from './rules/catalog.js';

const NAMES = ['youth', 'senior', 'extra', 'guide', 'meta'];

async function readJson(name) {
  const response = await fetch(`/data/${name}.json`);
  if (!response.ok) throw new Error(`${name} 자료를 받지 못함: ${response.status}`);
  return response.json();
}

let loading = null;
export function loadCatalog() {
  loading ??= Promise.all(NAMES.map(readJson)).then((files) => makeCatalog(Object.fromEntries(files.map((file, i) => [NAMES[i], file]))));
  // 받지 못했으면 다음에 다시 받아 본다.
  loading.catch(() => { loading = null; });
  return loading;
}
