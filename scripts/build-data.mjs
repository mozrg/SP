// Собирает компактный каталог меток из исходного снимка карты сообщества.
// Источник: Hideout Guides, интерактивная карта Silver Palace (city.json, декабрь 2026).
// Запуск: npm run data
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const sourcePath = path.join(here, 'source', 'hideout-city.json');
const outputPath = path.join(root, 'src', 'data', 'places.json');

const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
const rows = source.floors?.[0];

if (!Array.isArray(rows)) {
  throw new Error('В исходном файле нет floors[0]');
}

// 23 сундука из исходного набора имеют координаты другого уровня (локальные
// координаты подземелий) и попадают в воду северо-западнее города. В городе
// таких точек нет — отбрасываем их, чтобы метки стояли точно по местам.
const isOutOfCity = ([, category, x, y]) => category === 0 && x < 0.2 && y < 0.085;

let skipped = 0;
const places = [];
for (const [id, category, x, y, name] of rows) {
  if (!Number.isFinite(id) || !Number.isInteger(category) || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`Некорректная строка: ${JSON.stringify([id, category, x, y, name])}`);
  }
  if (isOutOfCity([id, category, x, y])) {
    skipped += 1;
    continue;
  }
  const place = [id, category, Number(x.toFixed(4)), Number(y.toFixed(4))];
  if (name) place.push(String(name));
  places.push(place);
}

const unique = new Set(places.map((place) => place[0]));
if (unique.size !== places.length) {
  throw new Error('В каталоге есть повторяющиеся ID');
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(places));
console.log(
  `Готово: ${places.length} меток → ${path.relative(root, outputPath)} (отброшено вне города: ${skipped})`,
);
