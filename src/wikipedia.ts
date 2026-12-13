/** A short summary of a city from Wikipedia (real text, free, no key). Its licence asks us to link back. */
export type CitySummary = { title: string; text: string; url: string };

const cache = new Map<string, Promise<CitySummary | null>>();

/** Tidies Wikipedia's summary text: drops gaps left by removed pronunciations, e.g. "Kyoto City , is". */
function tidy(text: string) {
  return text
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function lookUp(title: string, country: string): Promise<CitySummary | null> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  const response = await fetch(url);
  if (!response.ok) return null;
  const page = (await response.json()) as {
    type?: string;
    title?: string;
    extract?: string;
    content_urls?: { desktop?: { page?: string } };
  };
  // "may refer to" pages list several places; skip them
  if (page.type !== 'standard' || !page.extract || !page.title) return null;
  const text = tidy(page.extract);
  // Make sure it's the right place: the summary must mention the country (Georgetown in Guyana isn't Penang's)
  const c = country.toLowerCase();
  if (!text.toLowerCase().includes(c) && !page.title.toLowerCase().includes(c)) return null;
  return { title: page.title, text, url: page.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${title}` };
}

/**
 * Wikipedia's summary of a city, or null if there isn't a clear one. Tries "City" and then "City, Country".
 * Each city is only asked for once while the page is open.
 */
export function citySummary(city: string, country: string): Promise<CitySummary | null> {
  const key = `${city}|${country}`.toLowerCase();
  let found = cache.get(key);
  if (!found) {
    found = (async () => {
      for (const title of [city, `${city}, ${country}`]) {
        try {
          const summary = await lookUp(title, country);
          if (summary) return summary;
        } catch {
          return null; // offline or blocked: just show the general text
        }
      }
      return null;
    })();
    cache.set(key, found);
  }
  return found;
}

/** The first few sentences of a text. */
export function firstSentences(text: string, count: number) {
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z])/);
  return { short: sentences.slice(0, count).join(' '), more: sentences.length > count };
}
