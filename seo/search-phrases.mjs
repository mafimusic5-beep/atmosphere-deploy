// Colloquial weather vocabulary. Each line is a separate locale.
export const extraMetrics = {
  feels: `
    как ощущается|как ощущается температура|температура по ощущениям|по ощущениям на улице
    feels like outside|realfeel|wind chill|heat index|how it feels
    gefühlt|gefühlte lufttemperatur|gefühlte wärme|wie es sich anfühlt
    voelt aan|voelt als|hoe het aanvoelt
    як відчувається|відчуття температури|відчувається на вулиці
    cómo se siente|sensación de calor|sensación de frío
    température perçue|température en ressenti|quelle sensation
    sensação de calor|sensação de frio|como se sente`,
  pressure: `
    барометр|показания барометра|барометрическое давление|какое будет давление|атмосферным давлением|атмосферному давлению
    barometer|barometer reading|sea level pressure
    druck|barometer|barometrischer druck|barometrischen druck|luftdruckwerte
    druk|barometer|atmosferische druk|barometrische druk
    барометр|покази барометра|тиск повітря|атмосферного тиску|атмосферному тиску
    barómetro|presión del aire|presión del ambiente
    baromètre|pression de l'air|pression barométrique
    barómetro|barômetro|pressão do ar`,
  humidity: `
    какая влажность|относительная влажность|влажно|сыро|сырость|как влажно
    how humid|how muggy|humidity level|humid|muggy|stickiness
    relative feuchte|relative luftfeuchtigkeit|wie feucht|schwül|feucht
    hoe vochtig|hoe benauwd|relatieve luchtvochtigheid|klam|vochtig
    відносна вологість|наскільки волого|волого|сирість
    qué humedad|cuánta humedad|húmedo|bochorno
    quel taux d'humidité|taux d'humidité|humide|moite
    qual a umidade|qual a humidade|umidade do ar|humidade do ar|úmido|húmido|abafado`,
  temp: `
    сколько будет градусов|какая будет температура|температурой|минимальная температура|максимальная температура|градусов|градусы|тепло|холодно|жарко|прохладно|потеплеет|похолодает|мороз|жара|понадобится куртка
    how warm|how chilly|how many degrees|degrees|warm enough|cold outside|hot outside|chilly|temperature high|temperature low|high temperature|low temperature|is it hot|is it cold|get warmer|get colder|do i need a jacket
    wieviel grad|wie viele grad|gradzahl|wird es warm|wird es kalt|kalt|warm|heiß|frost|temperaturwert|höchsttemperatur|tiefsttemperatur
    hoeveel graden|hoe koud|fris|koud|warm|temperatuurwaarde|wordt het warmer|wordt het kouder|minimumtemperatuur|maximumtemperatuur
    скільки буде градусів|температуру повітря|мінімальна температура|максимальна температура|градусів|градуси|тепло|холодно|спекотно|прохолодно|потеплішає|похолодає|мороз|спека
    cuántos grados hará|qué temperatura hará|temperatura mínima|temperatura máxima|grados|hará calor|hará frío|calor|frío|refrescará|enfriará
    combien il fera|combien de degrés fera t il|température minimale|température maximale|degrés|il fera chaud|il fera froid|chaud|froid|gel|cailler|va se réchauffer|va se refroidir
    quantos graus vai fazer|quanto vai estar|qual a temperatura|temperatura mínima|temperatura máxima|graus|vai esfriar|vai arrefecer|vai esquentar|vai aquecer|frio|calor|quente`,
  rain: `
    дождём|дождем|дождика|дождик|дождливо|дождливый|дождливую|ливень|ливня|морось|моросить|моросит|ливни|снегопад|мокрый снег|град|зонтик|зонт|взять зонтик|брать зонтик|понадобится зонт|понадобится зонтик|будет ли дождь|dojd|dozhd
    rainy|rains|raining|drizzle|downpour|pouring rain|pouring|will it pour|sleet|snowfall|hail|shower|umbrella|raincoat|rain chance|wet weather
    regnet|regnerisch|regenschirm|regenschauer|schauer|platzregen|nieselregen|nieseln|hagel|schneefall|schneit|regenrisiko
    regent|regenachtig|regenbui|regenbuien|buien|motregen|miezeren|hagel|sneeuwt|paraplu|regenjas
    дощем|дощик|дощику|дощитиме|дощити|дощить|злива|зливу|зливи|мряка|мжичка|мжичити|снігопад|град|парасолька|парасольку|парасоля|парасолю
    lloverá|llueva|lloviendo|llueve|llovizna|lloviznará|aguacero|chubasco|chubascos|granizo|nevará|paraguas|impermeable
    pleut|pleuvra|pleuve|pluvieux|pluvieuse|bruine|bruiner|averse|grêle|grêler|neigera|neiger|parapluie|imperméable
    chove|choverá|chovendo|chuvisco|chuviscar|garoa|garoar|aguaceiro|pancada de chuva|granizo|nevar|guarda-chuva|guarda chuvas|capa de chuva|chance de chuva`,
  wind: `
    ветрено|ветренно|ветреный|ветреную|дует|дуть|сильный ветер|резкий ветер|порывистый ветер|порывы|шквал|шквалы|скорости ветра|ветром
    gust|gusts|gusty|breezy|breeze|how windy|strong winds|wind forecast
    windig|böen|windet|windgeschwindigkeiten|windrichtung|starker wind|starken wind|stürmisch
    winderig|waait|waaien|windvlaag|windvlagen|harde wind|hoe hard waait het|windrichting
    вітряно|вітряний|вітряною|дме|дутиме|сильний вітер|різкий вітер|шквал|шквали|пориви|напрямок вітру
    ventoso|ventosa|soplará|sopla el viento|rachas|ráfagas|viento fuerte
    venteux|venteuse|vent fort|beaucoup de vent|soufflera|souffle fort|rafales|direction du vent
    ventar|ventando|ventará|ventoso|ventosa|vento forte|rajadas|direção do vento|velocidade do vento`,
  sun: `
    когда солнце взойдёт|солнце взойдёт|солнце сядет|сколько светового дня|рассвет
    sun comes up|sun come up|sun goes down|sun go down|dawn|dusk|golden hour|sunset time|sunrise time
    sonne geht auf|sonne geht unter|dämmerung|tageslichtdauer
    zon komt op|zon gaat onder|zonsopkomst|daglichtduur
    сонце зійде|сонце сяде|світанок|тривалість дня
    salida del sol|el sol sale|se pone el sol|hora del ocaso
    heure du lever|heure du coucher|le soleil se lève|le soleil se couche|se lève le soleil|se couche le soleil|aube|crépuscule
    hora do nascer do sol|hora do pôr do sol|o sol nasce|o sol se põe|amanhecer|anoitecer`,
};

export const extraWeather = `
  метео|прогнозик|как там погода|сводка о погоде|сводку по погоде|погодные условия
  weather outlook|outlook|weather report|what's the weather like|conditions outside
  wetterausblick|wetterdaten|wetterlage|wie wird das wetter
  het weerbericht|weerpraatje|weersbericht|wat doet het weer
  прогнозик|метео|метеопрогноз|погодні умови|яка там погода
  parte meteorológico|parte del tiempo|estado del tiempo|qué tiempo hace
  bulletin météo|bulletin météorologique|prévisions du temps|temps qu'il fait|conditions météo
  boletim meteorológico|estado do tempo|como está o tempo|clima|condições meteorológicas|previsão horária`;

// Single framing words can disappear at the edge of a forecast clause.
export const extraGrammar = `
  ну а уж ещё еще уже пожалуйста плиз подскажи подскажите скажи скажите глянь посмотреть хочу хочется интересует нужна нужен надо нужно брать взять понадобится поздно рано будет ли либо однако но не без вместо только а потом начиная
  будь ласка будь-ласка скажіть скажи підкажи підкажіть глянь глянути дивитися хочу цікавить потрібна треба потрібно взяти брати знадобиться буде чи або проте але не без замість лише потім починаючи
  hey hi either alright check see need bring take use carry any some gonna should can could may wanna want look up whether maybe also but instead not no only according starting around ahead
  hallo moin entweder gern gerne mal bitte gibt kannst sagst kannst könntest sehen brauch brauche mitnehmen wollen möchte wohl brauchen nötig brauchst zu stattdessen sondern aber nicht kein keine keinen ohne nur weiter
  hoi hallo toch graag kun kan kunnen wil weten heb ik jij nodig meenemen moet moeten krijg krijgen zie even evenzo misschien maar niet geen zonder in plaats van alleen verder
  hola oye favor necesito llevar necesitaré debo hará hacer qué tal consulta quisiera quiero mirar ver mostrarme dame mira consultar me será toca tendremos habrá podrán según pero sino no sin o sea solo
  salut dis bonjour plait plaît vous soi s ca ça tu peut peux pourrais pourrais besoin faudra prendre prendrez prévoir prévoirait risque aura aurons serai serais il y aura plutot plutôt sinon mais pas ni sans juste veuillez stp svp
  oi olá favor podia poderia pode quero gostaria preciso precisar levar devo vou temos teremos terá previsão pro pra pelo pela nos nas espera aí ai porém mas não sem em vez de só somente`;

// These unambiguous frames contain otherwise meaningful place-name connectors.
export const fillerPhrases = `
  будь ласка|скажи пожалуйста|будьте добры|доброго дня
  could you please|can you tell me|can you show me|would you tell me|do i need to|would i need to|according to you|out of curiosity
  können sie mir sagen|kannst du mir sagen|kannst du mir zeigen
  kun je me vertellen|kun je me laten zien|heb ik nodig|alsjeblieft|alstublieft
  por favor|me puedes decir|me podrías decir|debo llevar
  s'il te plaît|s'il vous plaît|est-ce que|est-ce qu|y aura t il|fait-il|fera-t-il|va-t-il faire|d'après toi|aurai-je besoin de|j'aurai besoin de
  por favor|você pode me dizer|cê sabe|dá pra ver|será que`;
