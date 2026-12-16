// Match only a duration at the end of a search phrase, not digits in a city name.
const duration = /(?:^| )(?:(?:на|за|for(?: the)?|next|für|voor|para|por|sur|pour|de|komende) )?(?:(?:the|next) )?(\d{1,2}) (?:день|дня|дней|дні|днів|добу|діб|day|days|day forecast|tag|tage|tagen|dag|dagen|día|días|jour|jours|dia|dias)$/u;
export function periodIntent(normalized) {
  const match = normalized.match(duration);
  if (!match) return null;
  const days = Number(match[1]);
  return days >= 1 && days <= 46 ? { days, city: normalized.slice(0, match.index).trim() } : null;
}
