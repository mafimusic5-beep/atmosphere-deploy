import { stripServices } from './weather-services.mjs';
import { extraGrammar, extraMetrics, extraWeather, fillerPhrases } from './search-phrases.mjs';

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
const currentTime = 'сейчас|прямо сейчас|на данный момент|в данный момент|зараз|просто зараз|наразі|now|right now|currently|current|at the moment|jetzt|gerade|gerade jetzt|zurzeit|momentan|im moment|aktuell|aktuelles|aktueller|aktuelle|aktuellen|nu|op dit moment|ahora|ahora mismo|actualmente|maintenant|en ce moment|du moment|actuellement|agora|agora mesmo|atualmente';
const units = {
  day: 'день|дня|дней|дневный|дневная|дневное|сутки|суток|сутками|дні|днів|денний|денна|добу|доби|діб|day|days|tag|tage|tagen|tägig|tägige|tägigen|dag|dagen|daags|daagse|día|días|jour|jours|dia|dias',
  week: 'неделя|неделю|недели|недель|тиждень|тижні|тижнів|week|weeks|woche|wochen|weken|semana|semanas|semaine|semaines',
  month: 'месяц|месяца|месяцев|місяць|місяці|місяців|month|months|monat|monate|monaten|maand|maanden|mes|meses|mois|mês',
  time: `
    час|часа|часов|часу|часами|ч|минута|минуту|минуты|минут|мин|секунда|секунды|секунд|сек|год|года|лет
    hour|hours|hr|hrs|h|minute|minutes|min|mins|second|seconds|sec|secs|year|years
    stunde|stunden|std|minuten|minute|sekunde|sekunden|jahr|jahre|jahren
    uur|uren|u|minuut|minuten|seconde|seconden|jaar|jaren
    година|годину|години|годин|год|хвилина|хвилину|хвилини|хвилин|хв|секунда|секунду|секунди|секунд|рік|роки|років
    hora|horas|minuto|minutos|segundo|segundos|año|años
    heure|heures|h|min|minute|minutes|seconde|secondes|an|ans|année|années
    hora|horas|minuto|minutos|segundo|segundos|ano|anos`,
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
  l le la les un une des du de à au aux en dans pour pendant sur et ou ce cet cette ces prochains prochaines prochain prochaine venir quel quelle quels quelles qu est fait fera il va t montre montrez dire me matin soir nuit
  se o os a as um uma uns umas do da dos das em para por durante sobre este esta estes estas próximos próximas próximo próxima seguintes seguinte vêm vem que qual quando como será estará estar faz vai ficar diga mostre manhã tarde noite
  дай дайте давай дізнайся чекай що цілий цілого вероятность ймовірність chance probability doing time will have might how's whats it’s ne donner avons mon ma mijn jouw du ton ta mein meine me sont metterà ao fazer levando usar primer
  wanneer hay hora heure cai fica é je moi voudrais avoir voilà prévoit suivants suivantes qui viennent c'est quoi risiko quel temps ta peut-être entre nesta neste between zwischen tussen між между vs
  ${extraGrammar}`;
const previous = 'прошлый прошлую прошлые предыдущую предыдущие минувшую попередній попередню минулий минулу last previous past vergangenen letzte letzten vergangene afgelopen vorige pasado pasada última últimos últimas dernière dernier dernières derniers précédent précédente passé passée passada passados passadas anterior';
const periodModifier = 'ближайшие ближайших следующую следующие следующих найближчі найближчих наступні наступних next upcoming coming following nächste nächsten naechste naechsten komende volgende próxima próximas próximo próximos proximas proxima proximos proximo prochains prochaines prochain prochaine seguintes seguinte';
const multipliers = {day:1, week:7, month:30};
const maxDays = 46;
const negatives = 'not no without nicht kein keine keinen ohne niet geen zonder не без ні ані sin ne pas sans ni não sem';
const alternatives = 'or oder of или либо чи або o ou versus vs';
const coordination = 'and und en и та й і y et e';
const sequenceCorrection = 'but sondern aber maar но зато а але проте sino pero mais mas';
const uncertainAmount = 'несколько|пару тройку|нескольких|декілька|кілька|a few|several|some|ein paar|einige|mehrere|een paar|enkele|verschillende|unos cuantos|varios|algunos|quelques|plusieurs|certains|alguns|vários|uns quantos';
const unsupportedDate = 'вчера|позавчера|выходные|выходных|минулий вікенд|учора|вчора|позавчора|вихідних|вихідні|вікенд|yesterday|last night|weekend|week end|gestern|vorgestern|wochenende|gisteren|eergisteren|weekend|ayer|anteayer|fin de semana|hier|avant hier|week end|ontem|anteontem|fim de semana|final de semana';
const unsupportedMetric = 'видимость|видимости|качество воздуха|уф индекс|ультрафиолет|пыльца|видимість|видимості|якість повітря|уф індекс|пилок|visibility|air quality|uv index|pollen|sichtweite|luftqualität|uv index|pollenflug|zichtbaarheid|luchtkwaliteit|pollen|visibilidad|calidad del aire|índice uv|polen|visibilité|qualité de l’air|indice uv|pollen|visibilidade|qualidade do ar|índice uv|pólen';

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
const metricIndex=phraseMap(Object.entries(metrics).map(([field, phrases])=>[field,phrases+'\n'+extraMetrics[field]]));
const weatherIndex=phraseMap([[true,weather+'\n'+extraWeather]]);
const fillerIndex=phraseMap([[true,fillerPhrases]]);
const grammarTerms=phraseMap([[true,grammar]],/\s+/);
const pastTerms=phraseMap([[true,previous]],' ');
const negativeTerms=phraseMap([[true,negatives]],' ');
const alternativeTerms=phraseMap([[true,alternatives]],' ');
const amountConnectors=phraseMap([[true,alternatives+' '+coordination+' '+sequenceCorrection+' to through bis tot a à até hasta jusqu’à до']], ' ');
const correctionTerms=phraseMap([[true,sequenceCorrection]],' ');
const uncertainAmounts=phraseMap([[null,uncertainAmount]]);
const unsupportedDates=phraseMap([[null,unsupportedDate]]);
const unsupportedMetrics=phraseMap([[null,unsupportedMetric]]);
const modifiers=phraseMap([[true,periodModifier]],' ');
const cityIntroducers=phraseMap([[true,'в во у in at im à au aux en em']], ' ');
const dateIntroducers=phraseMap([[true,'в во у на эту цей цю this next on am nächsten op komende volgende el próximo próxima le prochain prochaine no na próxima próximo']], ' ');
const dateDistance=phraseMap([[true,'через|спустя|in|after|nach|dans|over|en|em|dentro de|daqui a']]);
const distanceAfter=phraseMap([[true,'from now|ab jetzt|von jetzt an|vanaf nu|a partir de agora|a partir de ahora']]);
const rangeStarts=phraseMap([[true,'starting|beginning|starting on|beginning on|начиная с|починаючи з|ab|vanaf|a partir de|a contar de|à partir de']]);
const dateBounds=phraseMap([[true,'before|until|after|vor|bis|nach|tot|до|после|після|antes de|hasta|después de|avant|jusqu à|après|até|depois de']]);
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
  addPhrases(numberIndex,decades.split(' ').flatMap((tens,i)=>small.slice(0,9)
    .map((ones,j)=>[(i+2)*10+j+1,compound(tens,ones,j+1)])),'|');
}
addPhrases(numberIndex,[
  [0,'ноль|нуль|zero|null|nul|cero|zéro'],
  [1,'одна|одну|одной|одно|одного|a|an|eine|einen|einer|einem|ein|una|une|uma'],
  [2,'две|двух|двое|пару|дві|двох|двоє|zwo|duas|a couple of|couple of'],
  [3,'трёх|трое|троє|трьох'],[4,'четырёх|четверо|чотирьох|четверо'],[5,'пяти|п’яти'],[6,'шести|шістьох'],
  [7,'семи|сем|сімох|zevn'],[8,'восьми|вісьмох'],[9,'девяти|дев’яти'],
  [14,'catorze'],[16,'dezasseis'],[17,'dezassete'],[19,'dezanove'],[21,'veintiún|veintiuna'],
  [50,'пятьдесят|п’ятдесят|fifty|fünfzig|vijftig|cincuenta|cinquante|cinquenta'],
  [60,'шестьдесят|шістдесят|sixty|sechzig|zestig|sesenta|soixante|sessenta'],
  [90,'девяносто|дев’яносто|ninety|neunzig|negentig|noventa|quatre vingt dix'],
  [100,'сто|hundred|one hundred|hundert|honderd|cien|cent|cem'],
], '|');

// Deletion keys bound a typo lookup to one edit without scanning the vocabulary.
const vocabulary=new Set([dayIndex,weekdayIndex,currentIndex,unitIndex,presetIndex,metricIndex,weatherIndex,numberIndex]
  .flatMap(index=>[...index.values()].flatMap(entries=>entries.flatMap(entry=>entry.words))));
const edits=new Map();
function editKeys(word){
  return [word,...Array.from({length:word.length},(_,i)=>word.slice(0,i)+word.slice(i+1))];
}
for(const word of vocabulary){
  if(word.length<4)continue;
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
  if(word.length<4 || vocabulary.has(word) || grammarTerms.has(word))return [word];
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
        const shortWeatherTypo=(index===metricIndex || index===dayIndex || index===currentIndex) && token?.value.length<5;
        if(!token || used[i] || (token.value!==word && (exact || shortWeatherTypo || !token.spellings.includes(word)))){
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

function amountAt(tokens,start,used){
  if(!tokens[start] || used[start])return [];
  const {raw,value}=tokens[start];
  if(raw.toLowerCase()==='à')return [];
  if(/^\d+$/.test(value))return [{value:Number(value),end:start+1,edits:0}];
  return [...matching(numberIndex,tokens,start,used),...matching(uncertainAmounts,tokens,start,used,true)];
}

function unitAfter(tokens,amount,used){
  const next=amount.end+Number(modifiers.has(tokens[amount.end]?.value));
  const unit=tokens[next];
  const placeAfterArticle=tokens[amount.end-1].value==='a' && /^\p{Lu}/u.test(unit?.raw??'');
  return matching(unitIndex,tokens,next,used,placeAfterArticle);
}

const durationValue=(amount,unit)=>amount===null||unit==='time'?null:amount*multipliers[unit];

function clockAt(query,tokens,start,used){
  const first=tokens[start], next=tokens[start+1], last=tokens[start+2];
  if(used[start]||!next||used[start+1]||!/^\d{1,2}$/.test(first.value))return null;
  if(/^\d{2}$/.test(next.value)&&query.slice(first.end,next.start)===':')return {value:null,end:start+2,edits:0};
  if(next.value==='h' && last && !used[start+2] && /^\d{2}$/.test(last.value) &&
    first.end===next.start && next.end===last.start)return {value:null,end:start+3,edits:0};
  return null;
}

function bestMatch(candidates){
  const first=candidates[0];
  if(!first || first.values)return first;
  const alternatives=candidates.filter(item=>item.edits===first.edits && item.end===first.end && item.shared===first.shared);
  const values=[...new Set(alternatives.map(item=>item.value))];
  return values.length>1?{...first,values}:first;
}

function amountSequence(tokens, first, used, query, remaining=4){
  if(!remaining)return [];
  const connector=tokens[first.end];
  if(!connector || used[first.end])return [];
  const separator=query.slice(tokens[first.end-1].end,connector.start);
  const connected=amountConnectors.has(connector.value);
  if(!connected && !/[-–—/,.]/u.test(separator))return [];
  return amountAt(tokens,first.end+Number(connected),used).flatMap(second=>{
    const fractional=!connected && /^[.,]$/u.test(separator) && /^\d+$/.test(connector.value);
    const heads=[{amounts:[first,second],end:second,connector:connector.value,fractional}];
    for(const tail of amountSequence(tokens,second,used,query,remaining-1)){
      heads.push({...tail,amounts:[first,...tail.amounts],fractional:fractional||tail.fractional,connector:null});
    }
    return heads;
  });
}

function durationAt(tokens,start,used,query){
  if(!tokens[start] || used[start])return null;
  const possible=[];
  for(const amount of amountAt(tokens,start,used)){
    for(const unit of unitAfter(tokens,amount,used)){
      if(amount.edits+unit.edits>1)continue;
      const time=unit.value==='time';
      const value=durationValue(amount.value,unit.value);
      possible.push({value,end:unit.end,edits:amount.edits+unit.edits,time});
      if(!alternativeTerms.has(tokens[unit.end]?.value))continue;
      for(const following of amountAt(tokens,unit.end+1,used)){
        const after=tokens[following.end];
        const edits=amount.edits+unit.edits+following.edits;
        if(edits>1 || (after&&!cityIntroducers.has(after.value)))continue;
        const other=durationValue(following.value,unit.value);
        possible.push({value,values:[value,other],end:following.end,edits,time});
      }
    }

    // Alternative amounts can share the trailing unit, as in "7 or 14 days".
    for(const sequence of amountSequence(tokens,amount,used,query)){
      for(const unit of unitAfter(tokens,sequence.end,used)){
        const edits=sequence.amounts.reduce((sum,part)=>sum+part.edits,unit.edits);
        if(edits>1)continue;
        const values=sequence.amounts.map(part=>durationValue(part.value,unit.value));
        const correction=correctionTerms.has(sequence.connector) && isNegated(tokens,start);
        possible.push({value:sequence.fractional?null:values.at(-1),values:sequence.fractional||correction?null:values,
          end:unit.end,edits,shared:true,correction,time:unit.value==='time'});
      }
    }
  }
  if(possible.length){
    possible.sort((a,b)=>a.edits-b.edits || b.end-a.end || Number(Boolean(a.shared))-Number(Boolean(b.shared)));
    return {...bestMatch(possible),duration:true};
  }
  const preset=matching(presetIndex,tokens,start,used)[0];
  if(preset)return preset;
  const bare=matching(unitIndex,tokens,start,used,true).find(match=>match.value==='week'||match.value==='month');
  return bare ? {...bare,value:multipliers[bare.value]} : null;
}

function distanceAt(tokens,start,used,query){
  const prefix=matching(dateDistance,tokens,start,used,true)[0];
  if(!prefix)return null;
  return durationAt(tokens,prefix.end,used,query) ?? implicitTimeAt(tokens,prefix.end,used);
}

function implicitTimeAt(tokens,start,used){
  const unit=matching(unitIndex,tokens,start,used,true).find(match=>match.value==='time');
  return unit ? {...unit,value:null,time:true,duration:true} : null;
}

function weekdayAt(tokens,start,used){
  const preceding=tokens[start-1]?.value;
  const introduced=dateIntroducers.has(preceding)||modifiers.has(preceding);
  const match=bestMatch(matching(weekdayIndex,tokens,start,used,!introduced));
  if(!match)return null;
  const next=tokens[match.end];
  // A weekday can also start a place name, such as Friday Harbor.
  return next && !introduced && cityIntroducers.has(preceding) && !grammarTerms.has(next.value) &&
    !matching(weatherIndex,tokens,match.end,used,true).length ? null : match;
}

function isNegated(tokens,start){
  const prior=tokens[start-1]?.value;
  if(prior==='no' && ['sabado','domingo'].includes(tokens[start].value))return false;
  if(negativeTerms.has(prior)||pastTerms.has(prior))return true;
  // The negation can precede a short prepositional phrase: "not for next week".
  return (grammarTerms.has(prior)||modifiers.has(prior)) && !amountConnectors.has(prior) &&
    (negativeTerms.has(tokens[start-2]?.value)||pastTerms.has(tokens[start-2]?.value));
}

function fuzzyPlaceWord(query,tokens,index,used){
  const current=tokens[index],left=tokens[index-1],right=tokens[index+1];
  const insideCompound=(other,start,end)=>other && /^\p{L}/u.test(other.raw) && /^[-‐‑]$/u.test(query.slice(start,end));
  if(insideCompound(left,left?.end,current.start)||insideCompound(right,current.end,right?.start))return true;
  const prior=tokens[index-2]?.value;
  if(prior==='an' && left?.value==='der')return true;
  const introduced=cityIntroducers.has(prior)||['for','voor','pour','für','para'].includes(prior);
  return introduced && !used[index-2] && cityArticles.has(left?.value);
}

const available={days:[1,maxDays], dayOffset:[0,13], weekday:[0,6]};
function finishIntent(intent,evidence,tokens){
  const conflicting=new Set();
  const inclusive=[];
  for(const item of evidence){
    const {field,match,start}=item;
    const values=match.values??[match.value];
    const [min,max]=available[field]??[];
    const excluded=(!match.correction && isNegated(tokens,start)) ||
      (field!=='metric' && pastTerms.has(tokens[match.end]?.value));
    const supported=values.every(value=>value!==null && (min===undefined||value>=min&&value<=max));
    if(!excluded && new Set(values).size>1)conflicting.add(field);
    if(!excluded)inclusive.push({item,supported});
  }
  for(const field of ['days','dayOffset','weekday','metric','time']){
    const candidates=inclusive.filter(({item})=>item.field===field);
    const values=new Set(candidates.filter(({supported})=>supported).map(({item})=>item.match.value));
    if(values.size && candidates.some(({supported})=>!supported))conflicting.add(field);
    if(values.size>1)conflicting.add(field);
    if(values.size===1)intent[field]=values.values().next().value;
    if(!values.size && evidence.some(item=>item.field===field) && !conflicting.has(field))intent.blocked.push(field);
  }

  // A relative day and a weekday both target the same control.
  if(intent.dayOffset!==null && intent.weekday!==null){
    conflicting.add('dayOffset');
    conflicting.add('weekday');
  }
  // Alternatives between a single day and a forecast horizon are also one choice.
  const clauses=evidence.slice().sort((a,b)=>a.start-b.start);
  for(let i=1;i<clauses.length;i++){
    const before=clauses[i-1],after=clauses[i];
    if((before.field!==after.field || before.match.value!==after.match.value) &&
      tokens.slice(before.match.end,after.start).some(token=>alternativeTerms.has(token.value))){
      conflicting.add(before.field);
      conflicting.add(after.field);
    }
  }
  // A duration with an hourly component cannot be represented by the day selector.
  const timeSpans=inclusive.map(({item})=>item).filter(item=>item.field==='time' && item.match.duration);
  for(const {item} of inclusive){
    if(item.field!=='days' && !(item.field==='dayOffset' && item.match.duration))continue;
    if(timeSpans.some(span=>Math.abs(span.start-item.match.end)<=1 || Math.abs(item.start-span.match.end)<=1)){
      conflicting.add(item.field);
    }
  }
  if(intent.days!==null && intent.dayOffset>=intent.days){
    conflicting.add('days');
    conflicting.add('dayOffset');
  }
  if(intent.days!==null && (intent.dayOffset>0||intent.weekday!==null) &&
    clauses.some(item=>['dayOffset','weekday'].includes(item.field)&&item.match.rangeStart)){
    intent.days=null;
    intent.blocked.push('days');
  }
  for(const field of conflicting)intent[field]=null;
  intent.conflicts=[...conflicting];
  intent.blocked=intent.blocked.filter(field=>!conflicting.has(field));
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
      if(start+1<end){
        const nextWord=tokens[start+1];
        const joiner=query.slice(tokens[start].end,nextWord.start);
        const contraction=['s','re','ll','ve','d','t','m'].includes(nextWord.value);
        if(joiner==='-' || (!contraction && !['d','l'].includes(value) && /^['’‘ʻʼ]$/u.test(joiner)))break;
      }
      if(cityArticles.has(value) || (introducedCity && localCityArticles.has(value) && !/^à$/iu.test(tokens[start].raw)))article??=start;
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

function literalCityHints(query,tokens,used,spans,evidence,intent){
  if(tokens.some(token=>alternativeTerms.has(token.value)))return [];
  const bareName=!intent.city && spans.length===1 && used.every(Boolean);
  const placeWord=index=>tokens[index] && !used[index] && !grammarTerms.has(tokens[index].value) && /^\p{L}/u.test(tokens[index].raw);
  const adjacent=(index,from,until)=>placeWord(index) && /^\s*[-‐‑,]?\s*$/u.test(query.slice(from,until));
  const hints=[];
  for(const span of spans){
    const {start,match}=span;
    if(isNegated(tokens,start) || match.edits || (span.field==='metric'&&match.value===null))continue;
    if(!bareName && !adjacent(start-1,tokens[start-1]?.end,tokens[start].start) &&
      !adjacent(match.end,tokens[match.end-1].end,tokens[match.end]?.start))continue;
    const withoutSpan=used.slice();
    withoutSpan.fill(false,start,match.end);
    const city=remainingCity(query,tokens,withoutSpan);
    if(!city || city===intent.city || hints.some(item=>item.city===city))continue;
    const rest={days:null,dayOffset:null,weekday:null,metric:null,conflicts:[],blocked:[]};
    finishIntent(rest,evidence.filter(item=>item!==span),tokens);
    hints.push({city,metric:rest.metric,conflicts:rest.conflicts,blocked:rest.blocked});
    if(hints.length===2)break;
  }
  return hints;
}

export function parseSearchIntent(input){
  const raw=String(input??'').trim().normalize('NFKC').replace(/\s+/gu,' ');
  const stripped=stripServices(raw);
  const hasService=stripped!==raw;
  // Preserve the difference between a duration and a day offset if a place
  // phrase was inserted between the number and its unit.
  const query=stripped.replace(/(?<![\p{L}\p{N}])(на|через) (\d{1,2}) ((?:в|во) [\p{L}-]+(?: [\p{L}-]+){0,3}?) (день|дня|дней|неделю|недели|недель)(?!\p{L})/giu,
    '$1 $2 $4 $3');
  const tokens=[...tokensOf(query)].map(match=>{
    const value=fold(match[0]);
    return {start:match.index,end:match.index+match[0].length,raw:match[0],value,spellings:spellings(value)};
  });
  const used=tokens.map(()=>false);
  const intent={city:query,days:null,dayOffset:null,weekday:null,metric:null,recognized:hasService,conflicts:[],blocked:[]};
  if(hasService)intent.serviceMentioned=true;
  const evidence=[];
  const lexicalSpans=[];
  let weatherContext=hasService;
  for(let i=0;i<tokens.length;i++){
    if(used[i])continue;
    const previous=tokens[i-1], prior=tokens[i-2]?.value;
    const infinitive=previous?.value==='a' && ['va','vai','voy','van','volver','vuelve','empieza','empiece'].includes(prior);
    const introducedCity=previous && !infinitive && !used[i-1] &&
      ((cityIntroducers.has(previous.value) && (previous.value!=='a' || /^à$/iu.test(previous.raw))) ||
       (cityArticles.has(previous.value) && !used[i-2] && cityIntroducers.has(prior)));
    const exact=fuzzyPlaceWord(query,tokens,i,used);
    const duration=durationAt(tokens,i,used,query);
    const distance=distanceAt(tokens,i,used,query);
    const relative=duration && !['for','на','voor','für','pour','para','por'].includes(previous?.value) &&
      matching(distanceAfter,tokens,duration.end,used,true)[0];
    const metric=introducedCity?null:bestMatch(matching(metricIndex,tokens,i,used,exact));
    const generic=introducedCity?null:matching(weatherIndex,tokens,i,used,exact || tokens[i].value.length<4)[0];
    const uncertainMetric=metric?.edits && metric.edits===generic?.edits && metric.end===generic.end;
    const namedQualifier=metric && previous && !used[i-1] && !grammarTerms.has(previous.value) &&
      /^,\s*$/u.test(query.slice(previous.end,tokens[i].start)) && (evidence.some(item=>item.field==='metric') ||
        (/^\p{Lu}/u.test(tokens[i].raw) && !tokens[metric.end]));
    const rangeStart=matching(rangeStarts,tokens,i,used,true)[0];
    const startsOnDay=rangeStart && bestMatch(matching(dayIndex,tokens,rangeStart.end,used));
    const startsOn=startsOnDay || (rangeStart && weekdayAt(tokens,rangeStart.end,used));
    const bound=matching(dateBounds,tokens,i,used,true)[0];
    const boundedDay=bound && (matching(dayIndex,tokens,bound.end,used,true)[0] || weekdayAt(tokens,bound.end,used));
    const matches=[
      [startsOn?{...startsOn,rangeStart:true}:null,startsOnDay?'dayOffset':'weekday'],
      [clockAt(query,tokens,i,used),'time'],
      [previous?.value==='на' && !tokens[i+1] && /^\d{1,2}$/.test(tokens[i].value) ?
        {value:null,end:i+1,edits:0}:null,'days'],
      [previous?.value==='на'||modifiers.has(previous?.value)?implicitTimeAt(tokens,i,used):null,'time'],
      [distance,distance?.time?'time':'dayOffset'],
      [relative?{...duration,end:relative.end}:duration,duration?.time?'time':relative?'dayOffset':'days'],
      [bestMatch(matching(dayIndex,tokens,i,used)),'dayOffset'],
      [weekdayAt(tokens,i,used),'weekday'],
      [boundedDay?{...boundedDay,value:null,values:null}:null,'dayOffset'],
      [matching(unsupportedDates,tokens,i,used,true)[0],'dayOffset'],
      [namedQualifier||uncertainMetric?null:metric,'metric'],
      [introducedCity?null:matching(unsupportedMetrics,tokens,i,used,true)[0],'metric'],
      [generic,'weather'],
    ].filter(([match])=>match).sort(([a],[b])=>a.edits-b.edits || b.end-a.end);
    if(!matches.length)continue;
    const [match,field]=matches[0];
    used.fill(true,i,match.end);
    if(field!=='weather'&&field!=='metric'){
      if(pastTerms.has(tokens[i-1]?.value))used[i-1]=true;
      if(pastTerms.has(tokens[match.end]?.value))used[match.end]=true;
    }
    const span={field,match,start:i};
    if(field!=='weather')evidence.push(span);
    if(field==='metric'||field==='weather')lexicalSpans.push(span);
    if(field==='weather'||field==='metric')weatherContext=true;
    intent.recognized=true;
  }
  if(weatherContext){
    for(let i=0;i<tokens.length;i++){
      const current=matching(currentIndex,tokens,i,used)[0];
      if(!current)continue;
      used.fill(true,i,current.end);
      evidence.push({field:'dayOffset',match:current,start:i});
    }
  }
  if(intent.recognized){
    for(let i=0;i<tokens.length;i++){
      const filler=matching(fillerIndex,tokens,i,used,true)[0];
      if(filler)used.fill(true,i,filler.end);
    }
    finishIntent(intent,evidence,tokens);
    intent.city=remainingCity(query,tokens,used);
    const hints=literalCityHints(query,tokens,used,lexicalSpans,evidence,intent);
    if(hints.length)intent.literalCityHints=hints;
  }
  return intent;
}
