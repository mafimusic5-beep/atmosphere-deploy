// County and regional aliases verified for ambiguous or qualified forecast searches.
// Keep GeoNames IDs and URL slugs stable.
const localities = new Map([
  [2638778,{region:'Cornwall', phrases:['st ives cornwall','st ives cornwall uk','saint ives cornwall']}],
  [2638776,{region:'Cambridgeshire', phrases:['st ives cambridgeshire','saint ives cambridgeshire']}],
  [2638777,{region:'Dorset', phrases:['st ives dorset','saint ives dorset']}],
  [2644972,{region:'Lancashire', phrases:['lancaster lancashire','lancaster england','lancaster uk']}],
  [2645826,{region:'Cumbria', phrases:['kendal cumbria','kendal lake district']}],
  [2939949,{phrases:['cochem an der mosel','cochem mosel']}],
  [2810808,{phrases:['wernigerode harz','wernigerode im harz']}],
]);
export const qualifiedPlaces = new Map([...localities].flatMap(([id,value]) => value.phrases.map(phrase => [phrase,id])));
export function disambiguate(place) {
  if (!place) return place;
  const region = localities.get(place.id)?.region;
  return region ? {...place,region} : place;
}
