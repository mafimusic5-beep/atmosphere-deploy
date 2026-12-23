import assert from 'node:assert/strict';
import { parseSearchIntent } from '../search-intent.mjs';

function* orders(parts) {
  if (!parts.length) yield [];
  for (const part of parts) {
    for (const rest of orders(parts.filter(x => x !== part))) yield [part, ...rest];
  }
}

const cities = ['Москва','Казань','Санкт-Петербург','Нижний Новгород','Ростов-на-Дону','Псков',
  'Сочи','Новосибирск','Минск','Великие Луки','Набережные Челны','Орёл','Тула','Уфа',
  'Пермь','Омск','Киров','Йошкар-Ола','Нью-Йорк','Берлин'];
const periods = [
  ['сегодня','dayOffset',0], ['завтра','dayOffset',1], ['послезавтра','dayOffset',2],
  ['на неделю','days',7], ['на 10 дней','days',10], ['на две недели','days',14],
  ['на месяц','days',30], ['через 3 дня','dayOffset',3],
];
let count = 0;
function check(query, city, field, value) {
  const intent = parseSearchIntent(query);
  assert.equal(intent.city, city, query);
  for (const key of ['days','dayOffset','weekday','metric']) {
    assert.equal(intent[key], key === field ? value : null, query);
  }
  assert.deepEqual([...intent.conflicts, ...intent.blocked], [], query);
  count++;
}

for (const city of cities) {
  for (const [phrase,field,value] of periods) {
    for (const service of ['','Метеофакт','meteofact.ru','Яндекс Погода','Гисметео','РП5','Метеофакт Gismeteo']) {
      for (const weather of ['', 'погода']) {
        for (const order of orders([city,phrase,weather,service].filter(Boolean))) {
          check(order.join(' '), city, field, value);
        }
      }
    }
  }
  for (const [phrase,field,value] of [['на 7 дней','days',7],['через 3 дня','dayOffset',3],['на две недели','days',14]]) {
    for (const service of ['Метеофакт','Яндекс Погода','РП5','Gismeteo']) {
      for (let i=0; i<=3; i++) {
        const words = phrase.split(' ');
        words.splice(i, 0, service);
        check(['погода',city,...words].join(' '),city,field,value);
      }
    }
  }
}
console.log('Passed ' + count + ' weather query permutations and service insertions');
