'use strict';

const element = id => document.getElementById('widget-' + id);
const config = JSON.parse(element('config').textContent);
const city = element('city'), theme = element('theme'), size = element('size'), language = element('language');
const unit = element('unit'), shape = element('shape');
const frame = element('preview'), code = element('code'), results = element('results');
const searchStatus = element('search-status'), copyStatus = element('copy-status');
let selected = {id:config.id, name:config.label}, timer, request;
const escapeHTML = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

function update() {
  const url = '/embed/weather/' + selected.id + '/' + language.value + '/' + theme.value + '/' + size.value + '/' + (unit.value==='c' && shape.value==='round' ? '' : unit.value + '/' + shape.value + '/');
  const {width,height} = config.sizes[size.value];
  const title = 'Meteofact · ' + selected.name;
  frame.width = width;
  frame.height = height;
  frame.style.width = '100%';
  frame.style.maxWidth = width + 'px';
  frame.style.colorScheme = theme.value==='auto' ? 'light dark' : theme.value==='dark' ? 'dark' : 'light';
  frame.title = title;
  if (frame.getAttribute('src') !== url) frame.src = url;
  code.value = '<iframe src="' + config.origin + url + '" title="' + escapeHTML(title) + '" width="' + width +
    '" height="' + height + '" style="display:block;width:100%;max-width:' + width +
    'px;border:0" loading="lazy" referrerpolicy="no-referrer"></iframe>';
  copyStatus.textContent = '';
}
function resetSearch() {
  clearTimeout(timer);
  request?.abort();
  results.replaceChildren();
  results.hidden = true;
}
city.addEventListener('input', () => {
  resetSearch();
  searchStatus.textContent = config.text.select;
  const q = city.value.trim();
  if (q.length < 2) return;
  timer = setTimeout(async () => {
    request = new AbortController();
    const {signal} = request;
    try {
      const response = await fetch('/api/widget/places?' + new URLSearchParams({q,lang:config.lang}), {signal});
      if (!response.ok) throw Error('City search unavailable');
      const data = await response.json();
      if (signal.aborted) return;
      searchStatus.textContent = data.results.length ? config.text.select : config.text.none;
      for (const place of data.results) {
        const li = document.createElement('li'), button = document.createElement('button');
        button.type = 'button';
        button.textContent = [place.name,place.admin1,place.country].filter(Boolean).join(' · ');
        button.onclick = () => {
          selected = place;
          city.value = button.textContent;
          resetSearch();
          searchStatus.textContent = '';
          city.focus();
          update();
        };
        li.append(button);
        results.append(li);
      }
      results.hidden = !data.results.length;
    } catch (error) {
      if (!signal.aborted) searchStatus.textContent = config.text.error;
    }
  }, 300);
});
city.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    resetSearch();
    searchStatus.textContent = '';
  }
  if (event.key === 'ArrowDown' && !results.hidden) {
    event.preventDefault();
    results.querySelector('button')?.focus();
  }
});
for (const control of [size,theme,language,unit,shape]) control.addEventListener('change',update);
element('copy').addEventListener('click',async () => {
  try {
    await navigator.clipboard.writeText(code.value);
    copyStatus.textContent = config.text.copied;
  } catch {
    code.focus();
    code.select();
    copyStatus.textContent = config.text.fallback;
  }
});
