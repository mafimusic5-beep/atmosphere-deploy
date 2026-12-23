// Adapted from GeoNames admin1CodesASCII and alternateNamesV2 (CC BY 4.0).
import names from './regions-ru.json' with {type:'json'};

export function russianRegion(code) {
  return names[code]?.replace(/ (Область|Край|Автономный Округ)(?=$|-)/gu, s => s.toLowerCase());
}

export function regionFor(place, lang) {
  if (lang === 'ru' && place.region) return russianRegion(place.country + '.' + place.admin1) || place.region;
  return place.region;
}
