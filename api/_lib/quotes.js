import fs from 'node:fs';
import path from 'node:path';

let cachedQuotes = null;

export function getQuotes() {
  if (cachedQuotes) return cachedQuotes;
  try {
    const fileUrl = new URL('../../data/quotes.json', import.meta.url);
    cachedQuotes = JSON.parse(fs.readFileSync(fileUrl, 'utf-8'));
  } catch {
    const fallbackPath = path.join(process.cwd(), 'data', 'quotes.json');
    cachedQuotes = JSON.parse(fs.readFileSync(fallbackPath, 'utf-8'));
  }
  return cachedQuotes;
}

export function getQuoteById(id) {
  const quotes = getQuotes();
  return quotes.find((q) => q.id === id) || quotes[0];
}

export function getQuotesCatalogForPrompt() {
  return getQuotes()
    .map((q) => `${q.id}|${q.good_type}|${q.four_gives}|${q.tags.join(',')}|${q.text}`)
    .join('\n');
}

export function pickFallbackQuote(goodType) {
  const quotes = getQuotes();
  const candidates = quotes.filter((q) => q.good_type === goodType);
  const pool = candidates.length > 0 ? candidates : quotes;
  return pool[Math.floor(Math.random() * pool.length)];
}
