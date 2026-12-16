# Meteofact. Международные страницы прогноза

Один сервер Node.js обслуживает прежний интерфейс Meteofact, GeoNames, серверный прогноз, API для интерфейса и XML-карты сайта. Приложение использует Open-Meteo с прежними координатами, полями, единицами и горизонтом 14 дней.

## Каталог и локальный запуск

Нужны Node.js 24 LTS (или Node.js 22.13+ с `node:sqlite`) и Python 3 со SQLite. Храните выгрузки и SQLite вне каталога веб-сервера и Git. Загрузите `allCountries.zip`, `alternateNamesV2.zip` и `admin1CodesASCII.txt` из [официального каталога GeoNames](https://download.geonames.org/export/dump/).

```sh
export MF_DATA=/path/to/meteofact-stage
mkdir -p "$MF_DATA"
python3 seo/import_geonames.py --places /path/to/allCountries.zip \
  --names /path/to/alternateNamesV2.zip --regions /path/to/admin1CodesASCII.txt \
  --out "$MF_DATA/places.sqlite"
node seo/test/integration.mjs
MF_BACKGROUND=0 node seo/server.mjs
# В другом терминале
node seo/refresh.mjs 701404
curl -fsS http://127.0.0.1:8787/ru/weather/melitopol-701404/
curl -fsS http://127.0.0.1:8787/sitemap.xml
```

Импорт сохраняет весь класс населённых пунктов `P`. Исторические, заброшенные и разрушенные поселения остаются в SQLite для полноты выгрузки и исключаются из активных страниц. Данные и правки названий атрибутированы GeoNames по CC BY 4.0. База каталога заменяется атомарно после проверки целостности. После обновления файла перезапустите сервер, чтобы он открыл новую версию. Обновляйте выгрузки отдельно от релизов приложения.

Один GeoNames ID соответствует одному набору URL для четырёх языков. Канонический путь содержит читаемый slug и ID. Путь с ID или старым slug перенаправляется на актуальный с 301. Locale в URL определяет язык и прогноз страницы. Главная сохраняет выбор языка по IP Cloudflare, ручной выбор и сохранённый город. Поиск учитывает названия и алиасы GeoNames, распространённые формулировки запросов о погоде и словарь частых русских форм. Для недостающих переводов используются названия из исходной выгрузки. При поиске без совпадений используется Open-Meteo Geocoding.

## Кэш и индексация

- Первый запрос к доступному месту получает прогноз через сервер. SQLite хранит сжатые ответы, повторные запросы и языковые версии используют одну запись на координаты. Параллельные промахи объединяются. Кэш действует до двух часов от наблюдения и истекает при смене местного дня. При отсутствии валидного прогноза городская страница возвращает 503 с `Retry-After`.
- SQLite учитывает частоту вызовов в скользящих окнах. Запрос прогноза содержит 23 поля на 14 дней. По примеру тарификации 15 полей = 1,5 вызова, оценка — 2,3. Локальный лимитер округляет вверх до трёх единиц. Геокодирование резервирует одну единицу. Общие потолки составляют 200 единиц в минуту, 2 000 в час, 9 000 за сутки и 270 000 за 31 день. Прогреву доступно до 45% каждого окна и два параллельных запроса. Пользовательские запросы могут использовать оставшийся общий бюджет. Прогрев пропускает действующие ответы и не запрашивает повторно прогноз, который всё равно истечёт с местной полуночью. HTTP 429 приостанавливает обращения с учётом `Retry-After`. При общем исходящем IP сторонние клиенты также расходуют квоту провайдера.
- `MF_INDEX_LIMIT` задаёт начальную группу из 40 мест по умолчанию. Приоритет получают Мелитополь, столицы и крупные населённые пункты. Фоновая очередь обновляет прогнозы по очереди перед истечением кэша. Город за пределами группы доступен пользователю с прогнозом и `noindex`. При `MF_INDEX_LIMIT=0` городские страницы исключаются из индексации. Верхняя граница авторасширения задаётся отдельно через `MF_INDEX_MAX`. По умолчанию она равна стартовой группе. Расширение на один шаг возможно после семи дней с не менее чем 18 часами фоновой активности в каждом суточном окне, при наличии свежих прогнозов для не менее 95% действующей группы и подтверждённом запасе бюджета. Недавний HTTP 429 возвращает расширенную группу к исходной. Перед изменением верхней границы снимите фактический отчёт `node seo/ops/quota-report.mjs` под пользователем службы.
- `robots.txt` объявляет `/sitemap.xml`. Карта содержит главную и отдельные XML-файлы по языку и диапазонам рангов, по 10 000 адресов на файл. В них попадают страницы текущей группы, для которых Meteofact уже получил прогноз. Ранее открытая страница остаётся в карте до 15 минут после истечения кэша. При сбое она отвечает 503 с Retry-After и исключается из карты при более длительном сбое. Просроченный прогноз не выводится. Каталог по странам связывает актуальные страницы обычными HTML-ссылками.
- Бесплатный API доступен для некоммерческого использования. Полная база обеспечивает поиск и адреса всех действующих мест. Постоянное обновление и индексация миллионов прогнозов потребуют другой ёмкости API или собственного экземпляра Open-Meteo. См. [условия API](https://open-meteo.com/en/terms) и [расчёт вызовов](https://open-meteo.com/en/pricing).

## Подключение на VPS

В GitHub Actions настроен интеграционный тест. Авторазвёртывание должно публиковать весь проверенный коммит как отдельный релиз и перезапускать только сервис Meteofact. Файлы в `seo/deploy/` показывают конфигурацию systemd и Nginx для отдельного пользователя `meteofact` и локального порта 8787. Сверьте версии, порт, пути, свободное место и память с фактическим сервером. В проверенном окружении каталог занял около 600 МиБ, архивы — около 600 МиБ. Для повторного импорта нужно место и под новый каталог и временные индексы.

Перед переключением сохраните текущий релиз, конфигурацию виртуального хоста и настройки действующего развёртывания Meteofact. Оставьте статический релиз доступным для восстановления. Проверьте Node.js, отдельно импортируйте каталог и запустите службу на loopback. Убедитесь, что `/healthz`, канонические URL, карты, четырёхъязычные прогнозы, TLS и клиентские сценарии работают. После `nginx -t` переключите только `meteofact.ru`. Для отката восстановите предыдущую конфигурацию сайта и выполните проверку и reload Nginx. Кэш, счётчики квот и GeoNames хранятся вне каталога релизов.

Для Search Console, Яндекс Вебмастера и Bing Webmaster Tools подходит подтверждение через DNS. Для файлового подтверждения положите выданный платформой файл `google*.html`, `yandex_*.html` или `BingSiteAuth.xml` в читаемый сервисом каталог `$MF_DATA/verification/`. После проверки публичных ответов и подтверждения владения отправьте `https://meteofact.ru/sitemap.xml` в каждую панель.

### Forecast-period SEO

City pages now link to localized period pages and a no-JavaScript 1–46 day selector.
The existing canonical city URL serves the 14-day period; /14-days/ redirects to it.
The normal first 14 days reuse the standard cache. Later dates are explicitly marked
as approximate regional ECMWF EC46 ensemble-mean values. The actual model can have
fewer than 46 usable daily values; non-indexed custom pages show only available
dates with a notice. Indexable incomplete pages return 503 rather than indexing missing data.

The first 100 already eligible cities can index 3, 5, 7, 10 and 30-day pages
in the existing enabled sitemap languages (ru/en/de/nl). A pilot warms up to ten
ready cities; other seasonal forecasts load on demand. A shared compressed
SQLite cache coalesces all long periods and locales per location.
Long calls consume four weighted units and have a separate limit of 10/hour,
50/day, 800/31 days, plus the existing global/backoff and background limits.
Sitemaps never contact the upstream provider.

Other periods are accessible but noindex by default. Melitopol/26 days is an explicit user-requested pilot, not a measured Search Console query. To adapt to measured demand,
retrieve Search Console Search Analytics data with dimensions ["page","query"]
and export the JSON response. Propose a reviewable allowlist (minimum three total
impressions per city/period; maximum 200 entries):

    node seo/ops/period-demand.mjs search-console.json > proposed-period-demand.json

Review the proposed IDs/periods, then replace seo/period-demand.json and commit
to the release branch. Explicit demand entries may promote periods outside the standard city cohort; they are bounded and listed in the home sitemap. Only complete, currently cached periods are listed. No automatic Search
Console account connection or credential storage is included.
