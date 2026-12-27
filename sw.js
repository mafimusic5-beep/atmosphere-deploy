'use strict';

// Keep forecasts network-only. When offline, show a neutral retry page.
const offline = {
  es:['Sin conexión','Conéctate a Internet para obtener el pronóstico actualizado.','Reintentar'],
  fr:['Hors connexion','Connectez-vous à Internet pour obtenir les prévisions actualisées.','Réessayer'],
  pt:['Sem ligação','Ligue-se à Internet para obter a previsão atualizada.','Tentar novamente'],
  uk: ['Немає підключення', 'Підключіться до інтернету, щоб отримати актуальний прогноз.', 'Повторити'],
  ru: ['Нет подключения', 'Подключитесь к интернету, чтобы получить актуальный прогноз.', 'Повторить'],
  en: ['You’re offline', 'Connect to the internet to get the latest forecast.', 'Retry'],
  de: ['Keine Verbindung', 'Stellen Sie eine Internetverbindung her, um die aktuelle Vorhersage abzurufen.', 'Erneut versuchen'],
  nl: ['Je bent offline', 'Maak verbinding met internet voor de actuele weersverwachting.', 'Opnieuw proberen'],
};
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.mode !== 'navigate' || url.origin !== self.location.origin ||
      !/^\/(?:$|(?:ru|en|de|nl|uk|es|fr|pt)\/weather\/[a-z0-9-]+\/(?:(?:tomorrow|day-after-tomorrow|(?:7|10|14|30)-days)\/)?$)/.test(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(() => {
    const locale = url.pathname.split('/')[1] || self.navigator.language?.split('-')[0];
    const lang = Object.hasOwn(offline, locale) ? locale : 'en';
    const [title, message, retry] = offline[lang];
    const html = '<!doctype html><html lang="' + lang + '"><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + ' | Meteofact</title>' +
      '<style>body{max-width:36rem;margin:3rem auto;padding:0 1rem;font:1rem/1.6 system-ui;color:#172432}</style>' +
      '<main><h1>' + title + '</h1><p>' + message + '</p><p><a href="">' + retry + '</a></p></main>';
    return new Response(html, {status:503, headers:{
      'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'X-Robots-Tag':'noindex',
    }});
  }));
});
