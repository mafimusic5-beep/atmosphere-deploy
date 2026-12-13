# Региональное продвижение Meteofact

Проверено 13 декабря 2026 г. Использованы публичные подсказки Google с параметрами языка и страны, страницы поставщиков прогноза и контакты региональных порталов. Подсказки подтверждают формулировки. Частотность, позиции и ожидаемые переходы из этой проверки не известны.

| Рынок | Города | Наблюдения |
| --- | --- | --- |
| Русский | Псков, Рыбинск, Великий Новгород | «погода в Пскове сегодня», «на завтра», «на неделю», «на 2 недели». Псков и Рыбинск представлены в Яндекс Погоде. У Рыбинска есть одноимённые населённые пункты. |
| Английский | Кендал, Ланкастер, Сент-Айвс | «weather in Kendal tomorrow», «weather in Lancaster UK this week», «weather in St Ives Cornwall next 14 days». BBC Weather покрывает все три. Без UK подсказки Lancaster включают Пенсильванию и Калифорнию. |
| Немецкий | Бамберг, Вернигероде, Кохем | «Wetter in Bamberg heute und morgen», «Wetter in Wernigerode Harz», «Wetter in Cochem an der Mosel», «7 Tage», «14 Tage». У meteoblue есть отдельные прогнозы. |
| Нидерландский | Делфт, Гауда, Зютфен | «weer in Delft vandaag», «weer in Gouda morgen», «weer in Zutphen per uur», «14 dagen». Все три города представлены в Buienradar. |

Один канонический адрес города и языка обслуживает прогноз на сегодня, завтра, неделю, 14 дней и по часам. Поиск распознаёт локальные формулировки. Названия берутся из GeoNames. Для Сент-Айвса уточняется графство, для Ланкастера — страна и Ланкашир.

Кохем и Сент-Айвс подходят для теста виджета на туристических страницах. Псков, Великий Новгород, Кендал, Ланкастер, Гауда и Делфт подходят для сравнения спроса на региональный прогноз. Приоритет дают практическая применимость виджета, географические уточнения и удобство почасового прогноза. Уже найденные страницы конкурентов исключают вывод о низкой конкуренции.

Файл `seo/research/regional-candidates.json` хранит GeoNames ID, наблюдавшиеся намерения, ссылки на конкурентов и контакты. Команда `MF_DATA=/path/to/meteofact node seo/ops/prioritize.mjs` читает каталог и выдаёт очередь с чередованием языковых рынков. Балл учитывает подтверждённые формулировки, население, географическое уточнение, подходящий контакт и найденного конкурента. После появления поисковых данных очередь можно пересчитать. Скрипт не меняет базу, кэш и настроенное расширение 40 → 60.

## Дополнительные рынки

- **Французский.** Для Кольмара видны «demain», «7 jours», «heure par heure», «15 jours». Подходит для первой локализационной пробы после подтверждения посещений из Франции. [Сравнить Météo-France](https://meteofrance.com/previsions-meteo-france/colmar/68000)
- **Испанский.** Для Ронды видны «hoy», «mañana», «14 días», «por horas» и «Málaga». При проверке спроса разделять страны. [Сравнить AEMET](https://www.aemet.es/es/eltiempo/prediccion/municipios/ronda-id29084)
- **Польский.** Для Закопане видны «dzisiaj», «jutro», «na tydzień» и «na weekend». Возможна туристическая проба. Нужна проверка польских форм названий и интерфейса. [Сравнить Meteoprog](https://www.meteoprog.pl/pl/weather/Zakopane/)

Подключение новых языков имеет смысл после проверки спроса и локализации полного прогноза, каталога и виджета. До этого в hreflang остаются четыре действующие версии.

## Площадки и правила размещения

| Площадка | Для кого и что подготовить | Требования |
| --- | --- | --- |
| [AlternativeTo](https://alternativeto.net/faq/#submitting-applications) | Карточка погодного сервиса для посетителей, ищущих альтернативу существующему прогнозу или виджету. | Аккаунт и модерация. Одна карточка с адресом проекта и проверяемыми функциями. |
| [Product Hunt](https://help.producthunt.com/en/collections/19793093-launch-guide) | Международный запуск нового виджета с демо. | Аккаунт. Проверить условие нового запуска или существенного обновления. |
| [DEV — Show DEV](https://dev.to/t/showdev) · [Правила](https://dev.to/code-of-conduct) | Технический разбор для веб-разработчиков с примером iframe, темами, политикой referrer и лимитами. | Аккаунт. Подготовить практический материал, пригодный читателям самостоятельно. |
| [Hacker News — Show HN](https://news.ycombinator.com/showhn.html) | Демонстрация на международной технической площадке. Конструктор должен открываться и работать сразу. | Аккаунт. Показать работающий инструмент и соблюдать правила сообщества. |
| [Notion Avenue — виджеты](https://www.notionavenue.co/notion-widgets) · [Редакция](https://www.notionavenue.co/contact) | Запрос на редакционную подборку для авторов страниц о поездках и городах. | Самостоятельная подача не подтверждена. Перед обращением проверить вставку в Notion, размещение зависит от редакции. |
| [VisitPskov](https://visitpskov.ru/contacts/) | Прогноз на странице прогулок или экскурсий по Пскову. | Получить согласие. Для коммерческой страницы отдельно подтвердить права использования. |
| [Visit Lake District — Кендал](https://www.visitlakedistrict.com/explore/kendal) · [Контакты](https://www.visitlakedistrict.com/contact-us) | Прогноз рядом с маршрутами по Камбрии. | Редакционное согласие. Публичная программа бесплатного размещения виджетов не подтверждена. |
| [Visit Cornwall](https://www.visitcornwall.com/contact-us) | Прогноз для Сент-Айвса с точной привязкой к Корнуоллу. | Редакционное согласие. |
| [Bamberg Tourismus](https://www.bamberg.info/kontakt/) · [Ferienland Cochem](https://www.ferienland-cochem.de/de/service/presse/pressekontakt) | Прогноз для прогулок по городу и поездок вдоль Мозеля. | Адресное обращение по конкретной странице. |
| [Welkom in Gouda](https://welkomingouda.nl/impressum) | Компактный нидерландский прогноз рядом с советами гостям Гауды. | Согласие издателя. |

Потенциал описан по тематике и аудитории площадок. Фактические переходы можно измерить после размещения. Условия бесплатного API ограничивают некоммерческое использование. [Условия Open-Meteo](https://open-meteo.com/en/terms)

## Описания для карточек

- **RU.** Meteofact показывает погоду по городам на сегодня, завтра, по часам и на 14 дней. Некоммерческие сайты могут бесплатно встроить виджет на русском, английском, немецком или нидерландском.
- **EN.** Meteofact shows current, hourly and 14-day weather for cities worldwide. Non-commercial sites can embed a free widget with four languages, three sizes and light or dark styling.
- **DE.** Meteofact bietet aktuelles Wetter, eine stündliche Vorhersage und einen 14-Tage-Ausblick für Orte weltweit. Nichtkommerzielle Websites können ein kostenloses Wetter-Widget in vier Sprachen einbetten.
- **NL.** Meteofact toont het actuele weer, de verwachting per uur en het weer voor 14 dagen. Voor niet-commerciële websites is er een gratis weerwidget in vier talen.

## Предложения о сотрудничестве

- **Псков.** «Здравствуйте! Для страницы пешеходных экскурсий по Пскову подготовили компактный прогноз с температурой и погодой на ближайшие дни. Можно открыть демо, подобрать размер и решить, будет ли блок полезен посетителям». [Демо для Пскова](https://meteofact.ru/ru/widget/?city=504341)
- **Кендал.** “Hello, we made a small weather widget for the Kendal destination page. It shows current conditions and the next few days. Would a compact preview be useful alongside your walking information?” [Kendal preview](https://meteofact.ru/en/widget/?city=2645826)
- **Кохем.** „Guten Tag, für Ihre Ausflugstipps an der Mosel bieten wir ein kompaktes Wetter-Widget für Cochem an. In der Vorschau können Sie Sprache, Größe und Design wählen. Wäre das für eine nichtkommerzielle Informationsseite interessant?“ [Vorschau Cochem](https://meteofact.ru/de/widget/?city=2939949)
- **Гауда.** “Hallo, voor jullie bezoekerspagina over Gouda hebben we een compacte weerwidget gemaakt met het actuele weer en de verwachting. Zouden jullie de Nederlandstalige voorbeeldweergave willen bekijken?” [Voorbeeld Gouda](https://meteofact.ru/nl/widget/?city=2755420)

Карточки, публикации и адресные обращения подготовлены для владельца. Заявки не отправлены.
