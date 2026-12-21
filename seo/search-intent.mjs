// Local vocabulary and grammar for the controls available on the forecast page.
// A query's language is independent of the language used to display the result.
const dayNames = [
  'сегодня|сьогодні|today|heute|vandaag|hoy|aujourd hui|aujourdhui|hoje|this morning|tonight|esta mañana|esta noche|ce matin|ce soir|heute abend|vanavond|esta manhã|hoje à noite|сегодня вечером|сьогодні ввечері',
  'завтра|tomorrow|morgen|mañana|demain|amanhã|tomorrow morning|morgen früh|mañana por la mañana|amanhã de manhã',
  'послезавтра|после завтра|післязавтра|після завтра|day after tomorrow|übermorgen|overmorgen|pasado mañana|después de mañana|après demain|depois de amanhã',
];
const weekdays = [
  'воскресенье|воскресенья|воскресенью|неділя|неділю|неділі|sunday|sonntag|zondag|domingo|dimanche',
  'понедельник|понедельника|понедельнику|понеділок|понеділка|понеділку|monday|montag|maandag|lunes|lundi|segunda-feira|segunda',
  'вторник|вторника|вторнику|вівторок|вівторка|вівторку|tuesday|dienstag|dinsdag|martes|mardi|terça-feira|terça',
  'среда|среду|среды|среде|середа|середу|середи|середі|wednesday|mittwoch|woensdag|miércoles|mercredi|quarta-feira|quarta',
  'четверг|четверга|четвергу|четвер|thursday|donnerstag|donderdag|jueves|jeudi|quinta-feira|quinta',
  'пятница|пятницу|пятницы|пятнице|пʼятниця|пʼятницю|пʼятниці|friday|freitag|vrijdag|viernes|vendredi|sexta-feira|sexta',
  'суббота|субботу|субботы|субботе|субота|суботу|суботи|суботі|saturday|samstag|sonnabend|zaterdag|sábado|samedi',
];
const currentTime = 'сейчас|прямо сейчас|на данный момент|зараз|просто зараз|наразі|now|right now|currently|at the moment|jetzt|gerade jetzt|zurzeit|momentan|nu|op dit moment|ahora|ahora mismo|actualmente|maintenant|en ce moment|actuellement|agora|agora mesmo|atualmente';
const units = {
  day: 'день|дня|дней|дні|днів|добу|доби|діб|day|days|tag|tage|tagen|dag|dagen|día|días|jour|jours|dia|dias',
  week: 'неделя|неделю|недели|недель|тиждень|тижні|тижнів|week|weeks|woche|wochen|weken|semana|semanas|semaine|semaines',
  month: 'месяц|месяца|месяцев|місяць|місяці|місяців|month|months|monat|monate|monaten|maand|maanden|mes|meses|mois|mês',
};
const presets = {
  7: 'weekly|semanal|hebdomadaire|wöchentlich|wekelijks|недельный|недельная|недельное|недельку|тижневий|тижнева|weekje',
  14: 'fortnight|fortnightly|quinzaine|quincena|quinzena|zweiwöchig|tweewekelijks|двухнедельный|двухнедельная|двотижневий|двотижнева',
  15: 'полмесяца|півмісяця|half a month|halben monat|halve maand|medio mes|demi mois|meio mês',
  30: 'monthly|mensual|mensuel|mensuelle|mensal|monatlich|maandelijks|месячный|месячная|місячний|місячна',
};
const metrics = {
  feels: 'ощущается|по ощущениям|ощущаемая температура|ощущаемую температуру|температура по ощущениям|відчувається|відчутна температура|температура за відчуттями|feels like|feels like temperature|apparent temperature|real feel|gefühlte temperatur|gevoelstemperatuur|sensación térmica|temperatura percibida|température ressentie|ressenti|sensação térmica|temperatura sentida',
  pressure: 'атмосферное давление|атмосферного давления|давление воздуха|давление|давления|атмосферний тиск|атмосферного тиску|тиск|тиску|pressure|air pressure|barometric pressure|atmospheric pressure|luftdruck|atmosphärischer druck|barometerstand|luchtdruk|atmosferische druk|presión atmosférica|presión barométrica|presión|pression atmosphérique|pression de l air|pression|pressão atmosférica|pressão barométrica|pressão',
  humidity: 'влажность воздуха|влажность|влажности|вологість повітря|вологість|вологості|humidity|relative humidity|luftfeuchtigkeit|feuchtigkeit|luchtvochtigheid|vochtigheid|humedad relativa|humedad|humidité relative|humidité|humidade relativa|umidade relativa|humidade|umidade',
  temp: 'температура воздуха|температуру воздуха|температура|температуру|температуры|сколько градусов|температура повітря|температури|скільки градусів|temperature|temperatures|air temperature|how hot|how cold|temperatur|temperaturen|wie warm|wie kalt|temperatuur|temperaturen|hoe warm|hoe koud|temperatura|temperaturas|cuántos grados|température|températures|combien de degrés|quantos graus',
  rain: 'осадки|осадков|вероятность осадков|вероятность дождя|дождь|дождя|дожди|снег|снега|опади|опадів|ймовірність опадів|ймовірність дощу|дощ|дощу|сніг|снігу|rain|rainfall|precipitation|chance of rain|snow|showers|niederschlag|niederschläge|niederschlagswahrscheinlichkeit|regen|regnen|regenwahrscheinlichkeit|schnee|neerslag|regen|regenkans|regenen|sneeuw|precipitación|precipitaciones|lluvia|llover|probabilidad de lluvia|nieve|précipitation|précipitations|pluie|averses|pleuvoir|risque de pluie|neige|precipitação|chuva|chover|probabilidade de chuva|neve',
  wind: 'ветер|ветра|ветру|скорость ветра|порывы ветра|направление ветра|вітру|вітер|швидкість вітру|пориви вітру|wind|wind speed|wind gusts|wind direction|windy|windgeschwindigkeit|windböen|windstärke|windsnelheid|windstoten|windkracht|viento|velocidad del viento|ráfagas de viento|vent|vitesse du vent|rafales de vent|vento|velocidade do vento|rajadas de vento',
  sun: 'восход|закат|время восхода|время заката|сход сонця|схід сонця|захід сонця|sunrise|sunset|daylight|sonnenaufgang|sonnenuntergang|zonsopgang|zonsondergang|amanecer|atardecer|puesta del sol|lever du soleil|coucher du soleil|nascer do sol|pôr do sol',
};
const weather = 'погода|погоду|погоды|погодой|прогноз|прогноза|метеопрогноз|сводка погоды|почасовая погода|почасовой прогноз|по часам|почасово|погоди|погодою|метеозведення|погодинно|погодинний прогноз|за годинами|weather forecast|weather|forecast|meteorological forecast|hourly forecast|hour by hour|hourly|wettervorhersage|wetterbericht|wetterprognose|wetter|vorhersage|stündlich|pro stunde|weerbericht|weersvoorspelling|weersverwachting|weer|per uur|pronóstico del tiempo|pronóstico meteorológico|pronóstico|predicción del tiempo|predicción meteorológica|predicción|previsión del tiempo|previsión meteorológica|previsión|tiempo|clima|por horas|météo|prévision météo|prévisions météo|prévision|prévisions|temps|par heure|heure par heure|previsão do tempo|previsão meteorológica|previsão|tempo|por hora';

// These words are removed only where they connect an intent to the place or bound the query.
// Interior words are retained, including the articles in names such as Santiago de Compostela.
const grammar = `
  в во у на с со за по о об к ко для до от и или как какая какое какие какой когда будет будут бы ближайший ближайшую ближайшие ближайших ближайшего следующую следующие следующих следующий следующего эту этот вперёд покажи покажите узнать прогнозируется ожидается ждать ждёт ждут ли что сколько утром вечером днём ночью
  з із зі та чи як яка яке які який коли будуть найближчі найближчих найближчого наступну наступні наступних наступного наступний цього цю цей далі покажіть дізнатися очікується чекає вранці увечері ввечері вночі вдень
  the a an of in at for to from around throughout over across and or on this next upcoming coming following what s how when will would is are there be like going it does do get give show tell me we should expect please during morning evening daytime afternoon night
  der die das des den dem ein eine einen einer am für im in um und oder von vom an auf bei bis ab pro über wie was wann welcher welche welches wird werden sein sieht aus ist es mir mich bitte zeig zeige sag kommende kommenden kommender kommendes nächste nächsten nächster nächstes früh morgens abends
  de het een in voor van te op over en of rond deze dit aankomende aankomend komend komende volgend volgende zal hoe wat wordt gaat het geef toon mij zien ochtend avond
  el la los las un una unos unas de del a al en para por durante sobre y o esta este estos estas siguiente siguientes próximas próximos próxima próximo viene que qué cuál cómo hará estará será va hacer hacerme dime muestra habrá
  l le la les un une des du de à au aux en pour pendant sur et ou ce cet cette ces prochains prochaines prochain prochaine venir quel quelle quels quelles qu est fait fera il va t montre montrez dire me matin soir nuit
  se o os a as um uma uns umas do da dos das em para por durante sobre este esta estes estas próximos próximas próximo próxima seguintes seguinte vêm vem que qual quando como será estará estar faz vai ficar diga mostre manhã tarde noite`;
const previous = 'прошлый прошлую прошлые предыдущую предыдущие минувшую попередній попередню минулий минулу last previous past vergangenen letzte letzten vergangene afgelopen vorige pasado pasada última últimos últimas dernière dernier dernières derniers précédent précédente passada passados passadas anterior';
const periodModifier = 'ближайшие ближайших следующую следующие следующих найближчі найближчих наступні наступних next upcoming coming following nächste nächsten naechste naechsten komende volgende próxima próximas próximo próximos proximas proxima proximos proximo prochains prochaines prochain prochaine seguintes seguinte';
const multipliers = {day:1, week:7, month:30};
const maxDays = 46;

const tokensOf = value => value.replace(/[ʼ’]/g,"'").matchAll(/[\p{L}][\p{L}\p{M}]*|\p{N}+/gu);
const fold = value => value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/ß/g,'ss');
const cyrillic = {
  а:'a', б:'b', в:'v', г:'g', ґ:'g', д:'d', е:'e', ё:'e', є:'ye', ж:'zh', з:'z', и:'i', і:'i', ї:'yi', й:'y', к:'k', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r', с:'s', т:'t', у:'u', ф:'f', х:'kh', ц:'ts', ч:'ch', ш:'sh', щ:'shch', ъ:'', ы:'y', ь:'', э:'e', ю:'yu', я:'ya',
};
const transliterations = [
  cyrillic,
  {...cyrillic, й:'j', х:'h', ц:'c', щ:'sch', ё:'yo'},
  {...cyrillic, й:'i', х:'h', ю:'iu', я:'ia', г:'h', є:'ie', ї:'i'},
  {...cyrillic, й:'j', х:'kh', г:'h', є:'ie', ї:'i'},
];
function spellingForms(phrase) {
  const lower = phrase.toLowerCase();
  const variants = new Set([lower,lower.replace(/[äöü]/g,c=>({ä:'ae',ö:'oe',ü:'ue'})[c])]);
  if (/\p{Script=Cyrillic}/u.test(lower)) {
    for (const table of transliterations) variants.add(lower.replace(/\p{Script=Cyrillic}/gu,c=>table[c]??c));
  }
  return [...variants].map(value=>[...tokensOf(value)].map(match=>fold(match[0])));
}
function addPhrases(index, entries, split) {
  for (const [value, phrases] of entries) {
    for (const phrase of phrases.split(split)) {
      for (const words of spellingForms(phrase)) {
        if (!words.length) continue;
        const first = words[0];
        if (!index.has(first)) index.set(first,[]);
        const matches = index.get(first);
        if (!matches.some(item=>item.value===value && item.words.join(' ')===words.join(' '))) matches.push({words,value});
      }
    }
  }
  return index;
}
const phraseMap = (entries, split=/[|\n]+/) => addPhrases(new Map(),entries,split);
const dayIndex=phraseMap(dayNames.map((names,i)=>[i,names]));
const weekdayIndex=phraseMap(weekdays.map((names,i)=>[i,names]));
const currentIndex=phraseMap([[0,currentTime]]);
const unitIndex=phraseMap(Object.entries(units));
const presetIndex=phraseMap(Object.entries(presets).map(([days,phrases])=>[Number(days),phrases]));
const metricIndex=phraseMap(Object.entries(metrics));
const weatherIndex=phraseMap([[true,weather]]);
const grammarTerms=phraseMap([[true,grammar]],/\s+/);
const pastTerms=phraseMap([[true,previous]],' ');
const modifiers=phraseMap([[true,periodModifier]],' ');
const cityIntroducers=phraseMap([[true,'в во у in at im à au aux en em']], ' ');
const dateIntroducers=phraseMap([[true,'в во у на эту цей цю this next on am nächsten op komende volgende el próximo próxima le prochain prochaine no na próxima próximo']], ' ');
const dateDistance=phraseMap([[true,'через|спустя|in|after|nach|dans|over|en|em|dentro de|daqui a']]);
const cityArticles = new Set(['the','den','el','la','los','las','le','les','l']);
const localCityArticles = new Set(['a','al','de','o','os','as']);

const writtenNumbers = [
  ['one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen',
    'twenty thirty forty', (tens,ones)=>`${tens} ${ones}`],
  ['один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать',
    'двадцать тридцать сорок', (tens,ones)=>`${tens} ${ones}`],
  ['один два три чотири пʼять шість сім вісім девʼять десять одинадцять дванадцять тринадцять чотирнадцять пʼятнадцять шістнадцять сімнадцять вісімнадцять девʼятнадцять',
    'двадцять тридцять сорок', (tens,ones)=>`${tens} ${ones}`],
  ['eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn',
    'zwanzig dreißig vierzig', (tens,ones,n)=>`${n===1?'ein':ones}und${tens}|${n===1?'ein':ones} und ${tens}`],
  ['een twee drie vier vijf zes zeven acht negen tien elf twaalf dertien veertien vijftien zestien zeventien achttien negentien',
    'twintig dertig veertig', (tens,ones)=>`${ones}en${tens}|${ones} en ${tens}`],
  ['uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve',
    'veinte treinta cuarenta', (tens,ones,n)=>`${tens} y ${ones}${tens==='veinte'?'|veinti'+(['','uno','dós','trés',null,null,'séis'][n]??ones):''}`],
  ['un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf',
    'vingt trente quarante', (tens,ones,n)=>`${tens} ${n===1?'et ':''}${ones}`],
  ['um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove',
    'vinte trinta quarenta', (tens,ones)=>`${tens} e ${ones}`],
];
const numberIndex=new Map();
for(const [lower,decades,compound] of writtenNumbers){
  const small=lower.split(' ');
  addPhrases(numberIndex,small.map((word,i)=>[i+1,word]),'|');
  addPhrases(numberIndex,decades.split(' ').map((word,i)=>[(i+2)*10,word]),'|');
  addPhrases(numberIndex,decades.split(' ').flatMap((tens,i)=>small.slice(0,i===2?6:9)
    .map((ones,j)=>[(i+2)*10+j+1,compound(tens,ones,j+1)])),'|');
}
addPhrases(numberIndex,[
  [1,'одна|одну|одной|одно|одного|a|an|eine|einen|ein|una|une|uma'],
  [2,'две|двух|дві|двох|zwo|duas|a couple of|couple of'],
  [3,'трёх|трьох'],[4,'четырёх|чотирьох'],[5,'пяти|п’яти'],[6,'шести|шістьох'],
  [7,'семи|сімох'],[8,'восьми|вісьмох'],[9,'девяти|дев’яти'],
  [14,'catorze'],[16,'dezasseis'],[17,'dezassete'],[19,'dezanove'],[21,'veintiún|veintiuna'],
], '|');

// Deletion keys bound a typo lookup to one edit without scanning the vocabulary.
const vocabulary=new Set([dayIndex,weekdayIndex,currentIndex,unitIndex,presetIndex,metricIndex,weatherIndex,numberIndex]
  .flatMap(index=>[...index.values()].flatMap(entries=>entries.flatMap(entry=>entry.words))));
const edits=new Map();
function editKeys(word){
  return [word,...Array.from({length:word.length},(_,i)=>word.slice(0,i)+word.slice(i+1))];
}
for(const word of vocabulary){
  if(word.length<5)continue;
  for(const key of editKeys(word)){
    if(!edits.has(key))edits.set(key,new Set());
    edits.get(key).add(word);
  }
}
function oneEdit(a,b){
  if(a.length>b.length)return oneEdit(b,a);
  const i=[...a].findIndex((c,j)=>c!==b[j]);
  if(i<0)return b.length-a.length<=1;
  if(b.length===a.length+1)return a.slice(i)===b.slice(i+1);
  if(a.length!==b.length)return false;
  return a.slice(i+1)===b.slice(i+1) ||
    (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
}
function spellings(word){
  if(word.length<5 || vocabulary.has(word) || grammarTerms.has(word))return [word];
  const neighbors=new Set(editKeys(word).flatMap(key=>[...(edits.get(key)??[])])
    .filter(candidate=>oneEdit(word,candidate)));
  return [word,...neighbors];
}

function matching(index,tokens,start,used,exact=false){
  const found=[];
  if (!tokens[start] || used[start]) return found;
  const keys=exact?[tokens[start].value]:tokens[start].spellings;
  for(const key of keys){
    for(const entry of index.get(key)??[]){
      let edits=0, matched=true;
      for(const [offset,word] of entry.words.entries()){
        const i=start+offset, token=tokens[i];
        if(!token || used[i] || (token.value!==word && (exact || !token.spellings.includes(word)))){
          matched=false;
          break;
        }
        if(token.value!==word)edits++;
      }
      if(matched && edits<=1)found.push({value:entry.value,end:start+entry.words.length,edits});
    }
  }
  return found.sort((a,b)=>a.edits-b.edits || b.end-a.end);
}

function durationAt(tokens,start,used){
  if (!tokens[start] || used[start]) return null;
  const number=Number(tokens[start].value);
  const amounts=Number.isInteger(number)&&number>0
    ? [{value:number,end:start+1,edits:0}]
    : matching(numberIndex,tokens,start,used);
  const possible=[];
  for(const amount of amounts){
    let next=amount.end;
    if(tokens[next] && modifiers.has(tokens[next].value))next++;
    for(const unit of matching(unitIndex,tokens,next,used)){
      const days=amount.value*multipliers[unit.value];
      possible.push({value:days,end:unit.end,edits:amount.edits+unit.edits});
    }
  }
  if(possible.length)return possible.sort((a,b)=>a.edits-b.edits || b.end-a.end)[0];
  const preset=matching(presetIndex,tokens,start,used)[0];
  if(preset)return preset;
  const bare=matching(unitIndex,tokens,start,used,true).find(match=>match.value!=='day');
  return bare ? {...bare,value:multipliers[bare.value]} : null;
}

function distanceAt(tokens,start,used){
  const prefix=matching(dateDistance,tokens,start,used,true)[0];
  if(!prefix)return null;
  const offset=durationAt(tokens,prefix.end,used);
  return offset && offset.value<=13 ? offset : null;
}

function weekdayAt(tokens,start,used){
  const preceding=tokens[start-1]?.value;
  const introduced=dateIntroducers.has(preceding)||modifiers.has(preceding);
  const match=matching(weekdayIndex,tokens,start,used,!introduced)[0];
  if(!match || pastTerms.has(preceding))return null;
  const next=tokens[match.end];
  // A weekday can also start a place name, such as Friday Harbor.
  return next && !introduced && cityIntroducers.has(preceding) && !grammarTerms.has(next.value) &&
    !matching(weatherIndex,tokens,match.end,used,true).length ? null : match;
}

function remainingCity(query,tokens,used){
  const pieces=[];
  for(let start=0;start<tokens.length;){
    if(used[start]){
      start++;
      continue;
    }
    let end=start;
    while(end<tokens.length&&!used[end])end++;
    const next=end;
    let introducedCity=false, article;
    while(start<end&&grammarTerms.has(tokens[start].value)){
      const value=tokens[start].value;
      if(cityArticles.has(value) || (introducedCity && localCityArticles.has(value)))article??=start;
      else article=undefined;
      introducedCity ||= cityIntroducers.has(value);
      start++;
    }
    while(end>start&&grammarTerms.has(tokens[end-1].value))end--;
    if(start<end && article!==undefined)start=article;
    if(start<end)pieces.push(query.slice(tokens[start].start,tokens[end-1].end));
    start=next;
  }
  return pieces.join(' ');
}

export function parseSearchIntent(input){
  const query=String(input??'').trim();
  const tokens=[...tokensOf(query)].map(match=>{
    const value=fold(match[0]);
    return {start:match.index,end:match.index+match[0].length,value,spellings:spellings(value)};
  });
  const used=tokens.map(()=>false);
  const intent={city:query,days:null,dayOffset:null,weekday:null,metric:null,recognized:false};
  let weatherContext=false;
  for(let i=0;i<tokens.length;i++){
    if(used[i])continue;
    const introducedCity=used[i-1]===false&&cityIntroducers.has(tokens[i-1].value);
    const matches=[
      [distanceAt(tokens,i,used),'dayOffset'],
      [durationAt(tokens,i,used),'days'],
      [matching(dayIndex,tokens,i,used)[0],'dayOffset'],
      [weekdayAt(tokens,i,used),'weekday'],
      [introducedCity?null:matching(metricIndex,tokens,i,used)[0],'metric'],
      [introducedCity?null:matching(weatherIndex,tokens,i,used)[0],'weather'],
    ].filter(([match])=>match).sort(([a],[b])=>a.edits-b.edits || b.end-a.end);
    if(!matches.length)continue;
    const [match,field]=matches[0];
    if(field==='days' && (pastTerms.has(tokens[i-1]?.value) || match.value<1 || match.value>maxDays)){
      i=match.end-1;
      continue;
    }
    used.fill(true,i,match.end);
    if(field!=='weather')intent[field]??=match.value;
    if(field==='weather'||field==='metric')weatherContext=true;
    intent.recognized=true;
  }
  if(weatherContext){
    for(let i=0;i<tokens.length;i++){
      const current=matching(currentIndex,tokens,i,used)[0];
      if(!current)continue;
      used.fill(true,i,current.end);
      if(intent.weekday===null)intent.dayOffset??=0;
    }
  }
  if(intent.recognized)intent.city=remainingCity(query,tokens,used);
  return intent;
}
