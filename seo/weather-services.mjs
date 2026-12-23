// Treat service names as complete phrases. A digit in RP5 must never become
// part of a duration. Keep the original query for exact GeoNames matches.
const providers = [
  'метео[ .-]*факт(?:а|е)?', 'meteo[ .-]*fa[ck]t', 'гис[ .-]*метео', 'gis[ .-]*meteo',
  'яндекс(?:а|е)?(?:[ .-]+погода)?', 'yandex(?:[ .-]+weather)?', 'погода[ .-]+яндекса',
  'рп[ .-]*5', 'rp[ .-]*5', 'рп[ .-]+пять', 'погода[ .-]*mail[.]ru',
  'гидрометцентр(?:а|е)?', 'фобос', 'метеовести', 'погода24', 'meteoinfo',
  'foreca', 'форека', 'sinoptik', 'синоптик', 'синоптика', 'meteoblue', 'accu[ .-]*weather', 'аккувезер',
  'open[ .-]*weather(?:map)?', 'open[ .-]*meteo', 'weather[.]com',
  '(?:the[ .-]+)?weather[ .-]+channel', 'weather[ .-]*underground', 'weather[ .-]*bug',
  'meteoprog', 'метеопрог', 'mail[.]ru[ .-]+погода', 'погода[ .-]+мэйл(?:[.]ру)?',
  'bbc[ .-]+weather', 'google[ .-]+weather', 'yr[.]no', 'wunderground', 'погода[.]ру',
  'pogoda[.]ru', 'погода[.]мэйл[.]ру', 'windy[.]com', 'wetter[.]com',
];
const lead = '(?:(?:по данным|по версии|с сайта|на сайте|according to|from)\\s+)?';
const host = '(?:https?://)?(?:www[.])?';
const suffix = '(?:[.](?:ru|com|net|org|ua|by|kz|de|nl|io|рф))?/?';
const service = new RegExp('(?<![\\p{L}\\p{M}\\p{N}_-])' + lead + host + '(?:' + providers.join('|') +
  ')' + suffix + '(?![\\p{L}\\p{M}\\p{N}_-]|[.]\\p{L})', 'giu');

export function stripServices(text) {
  return text.replace(service, ' ').replace(/\s+/gu, ' ').trim();
}
