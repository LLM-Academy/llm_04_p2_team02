// 지원 자료와 정답은 앱(mvp/v0.3-parkhong/app)의 것을 그대로 읽는다. 여기에 복사해 두지 않는다.
import { readFileSync } from 'node:fs';
import { makeCatalog } from '../public/rules/catalog.js';

const readJson = (path) => JSON.parse(readFileSync(new URL(`../../app/${path}`, import.meta.url), 'utf8'));
export const readData = (name) => readJson(`assets/data/${name}.json`);
export const readFixture = (name) => readJson(`test/fixtures/${name}.json`);

export const catalog = makeCatalog({
  youth: readData('youth'), senior: readData('senior'), extra: readData('extra'), guide: readData('guide'), meta: readData('meta'),
});

// day(2026, 12, 29)처럼 사람이 읽는 달로 적는다.
export const day = (year, month, date, hour = 0, minute = 0) => new Date(year, month - 1, date, hour, minute);
export const ids = (list) => list.map((x) => x.id);
