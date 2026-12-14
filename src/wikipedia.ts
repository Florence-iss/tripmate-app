import type { PhotoCredit } from './places';

/**
 * A short summary of a city from Wikipedia (real text, free, no key). Its licence asks us to link back.
 * `photo` is the page's own main photo (usually the city's best-known sight), with the credit its licence needs.
 */
export type CitySummary = { title: string; text: string; url: string; photo: CityPhoto | null };
export type CityPhoto = { uri: string; credit: PhotoCredit };

const cache = new Map<string, Promise<CitySummary | null>>();

// At most 3 cities are looked up at once (My trips can list many), to be gentle with Wikipedia
let running = 0;
const waiting: (() => void)[] = [];
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (running >= 3) await new Promise<void>((resolve) => waiting.push(resolve));
  running++;
  try {
    return await work();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

/** The same Commons photo at 960 px wide, for cards (Commons makes these sizes; originals stay as they are). */
export function cardSizePhoto(uri: string) {
  return uri.replace('/1920px-', '/960px-');
}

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
    originalimage?: { source?: string };
  };
  // "may refer to" pages list several places; skip them
  if (page.type !== 'standard' || !page.extract || !page.title) return null;
  const text = tidy(page.extract);
  // Make sure it's the right place: the summary must mention the country (Georgetown in Guyana isn't Penang's)
  const c = country.toLowerCase();
  if (!text.toLowerCase().includes(c) && !page.title.toLowerCase().includes(c)) return null;
  return {
    title: page.title,
    text,
    url: page.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${title}`,
    photo: await pagePhoto(page.title, page.originalimage?.source),
  };
}

/** A Commons file name from a Wikipedia image address ("…/thumb/…/1280px-Name.jpg?utm_…" -> "Name.jpg"). */
function fileName(source: string | undefined) {
  if (!source) return '';
  return decodeURIComponent(source.split('?')[0].split('/').pop() ?? '').replace(/^\d+px-/, '');
}

/** Maps, flags, seals and logos sit near the top of city pages too, but aren't views of the city. */
const NOT_A_VIEW = /map|flag|seal|logo|coat_of_arms|emblem|locator/i;

/**
 * The page's main photo, or, when that one can't be used (too small, like Yangon's, or not free), the first good
 * photo of the next few near the top of the article (usually the city's photo montage).
 */
async function pagePhoto(title: string, main: string | undefined): Promise<CityPhoto | null> {
  const mainName = fileName(main);
  const first = await commonsPhoto(mainName);
  if (first) return first;
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(title.replace(/ /g, '_'))}`;
    const response = await fetch(url);
    if (!response.ok) return null;
    const list = (await response.json()) as { items?: { type?: string; title?: string }[] };
    const names = (list.items ?? [])
      .slice(0, 6)
      .filter((item) => item.type === 'image' && item.title)
      .map((item) => (item.title ?? '').replace(/^File:/, ''))
      .filter((name) => name !== mainName && !NOT_A_VIEW.test(name))
      .slice(0, 3);
    for (const name of names) {
      const photo = await commonsPhoto(name);
      if (photo) return photo;
    }
  } catch {
    // offline or blocked: keep the page's usual photo
  }
  return null;
}

/** Drops HTML tags and extra spaces from Commons' credit fields. */
function plain(html: string | undefined) {
  return (html ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * A page's main photo from Wikimedia Commons, 1920 px wide, with its author and licence. Only real, free photos
 * that are wide enough for the top of the page: maps and logos (SVG/PNG), photos that aren't on Commons (not free to
 * reuse), tall photos and small ones are skipped, and the page keeps its usual photo.
 */
async function commonsPhoto(name: string): Promise<CityPhoto | null> {
  if (!/\.jpe?g$/i.test(name)) return null;
  try {
    const url =
      'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo' +
      `&iiprop=url|size|extmetadata&iiurlwidth=1920&titles=${encodeURIComponent(`File:${name}`)}`;
    const response = await fetch(url);
    if (!response.ok) return null;
    const answer = (await response.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            missing?: string;
            imageinfo?: {
              width?: number;
              height?: number;
              thumburl?: string;
              url?: string;
              descriptionurl?: string;
              extmetadata?: Record<string, { value?: string }>;
            }[];
          }
        >;
      };
    };
    const info = Object.values(answer.query?.pages ?? {})[0]?.imageinfo?.[0];
    if (!info?.width || !info.height || info.width < 1000 || info.width <= info.height) return null;
    const uri = info.thumburl ?? info.url;
    const artist = plain(info.extmetadata?.Artist?.value);
    const license = plain(info.extmetadata?.LicenseShortName?.value);
    if (!uri || !info.descriptionurl || !license) return null; // no licence = can't show it
    return { uri, credit: { artist: artist || 'Wikimedia Commons', license, url: info.descriptionurl } };
  } catch {
    return null;
  }
}

/**
 * Wikipedia's summary of a city, or null if there isn't a clear one. Tries "City" and then "City, Country".
 * Each city is only asked for once while the page is open.
 */
export function citySummary(city: string, country: string): Promise<CitySummary | null> {
  const key = `${city}|${country}`.toLowerCase();
  let found = cache.get(key);
  if (!found) {
    found = inTurn(async () => {
      for (const title of [city, `${city}, ${country}`]) {
        try {
          const summary = await lookUp(title, country);
          if (summary) return summary;
        } catch {
          return null; // offline or blocked: just show the general text
        }
      }
      return null;
    });
    cache.set(key, found);
  }
  return found;
}

/** The first few sentences of a text. */
export function firstSentences(text: string, count: number) {
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z])/);
  return { short: sentences.slice(0, count).join(' '), more: sentences.length > count };
}

/** Words a Wikipedia short description uses for food and drink ("Burmese noodle soup", "Malaysian dessert"). */
const FOOD_WORDS =
  /\b(dish|dishes|food|cuisine|soup|salad|noodles?|rice|curry|stew|snack|dessert|sweet|cake|bread|pastry|pancake|sandwich|dumplings?|porridge|sauce|condiment|drink|beverage|tea|coffee|juice|fritters?|skewers?|meat|fish|seafood|confection|delicacy|breakfast|street food)\b/i;

const dishCache = new Map<string, Promise<Map<string, CityPhoto>>>();

/**
 * Free Wikipedia photos for dishes, found by their exact names (or Wikipedia's own redirects, e.g. "Tea leaf salad"
 * -> "Lahpet"). Only pages whose short description says they are food or drink are used, so a name that means
 * something else (or several things) gets no photo. Dishes without one keep their icon. Two requests per plan.
 */
export function dishPhotos(names: string[]): Promise<Map<string, CityPhoto>> {
  const wanted = [...new Set(names.map((n) => n.trim()).filter(Boolean))].slice(0, 20);
  const key = wanted.join('|').toLowerCase();
  let found = dishCache.get(key);
  if (!found) {
    found = inTurn(() => lookUpDishes(wanted)).catch(() => new Map<string, CityPhoto>());
    dishCache.set(key, found);
  }
  return found;
}

async function lookUpDishes(names: string[]): Promise<Map<string, CityPhoto>> {
  const photos = new Map<string, CityPhoto>();
  if (names.length === 0) return photos;
  const pagesUrl =
    'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1' +
    `&prop=pageimages|description&piprop=name&pilicense=free&titles=${encodeURIComponent(names.join('|'))}`;
  const response = await fetch(pagesUrl);
  if (!response.ok) return photos;
  const answer = (await response.json()) as {
    query?: {
      normalized?: { from: string; to: string }[];
      redirects?: { from: string; to: string }[];
      pages?: { title: string; missing?: boolean; description?: string; pageimage?: string }[];
    };
  };
  const query = answer.query ?? {};
  // The page title each dish name ended up at, after Wikipedia's spelling fixes and redirects
  const step = (list: { from: string; to: string }[] | undefined, title: string) =>
    list?.find((r) => r.from === title)?.to ?? title;
  const fileOf = new Map<string, string>(); // dish name -> photo file
  for (const name of names) {
    const title = step(query.redirects, step(query.normalized, name));
    const page = query.pages?.find((p) => p.title === title);
    const description = page?.description ?? '';
    if (!page || page.missing || !page.pageimage) continue;
    if (!FOOD_WORDS.test(description) || /same term|same name|index of|disambiguation/i.test(description)) continue;
    if (!/\.(jpe?g|png)$/i.test(page.pageimage)) continue; // no drawings or maps (SVG)
    fileOf.set(name, page.pageimage);
  }
  if (fileOf.size === 0) return photos;

  const files = [...new Set(fileOf.values())];
  const infoUrl =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&prop=imageinfo' +
    `&iiprop=url|extmetadata&iiurlwidth=240&titles=${encodeURIComponent(files.map((f) => `File:${f}`).join('|'))}`;
  const infoResponse = await fetch(infoUrl);
  if (!infoResponse.ok) return photos;
  const info = (await infoResponse.json()) as {
    query?: {
      normalized?: { from: string; to: string }[];
      pages?: {
        title: string;
        missing?: boolean;
        imageinfo?: {
          thumburl?: string;
          descriptionurl?: string;
          extmetadata?: { Artist?: { value?: string }; LicenseShortName?: { value?: string } };
        }[];
      }[];
    };
  };
  for (const [name, file] of fileOf) {
    const title = step(info.query?.normalized, `File:${file}`);
    const image = info.query?.pages?.find((p) => p.title === title && !p.missing)?.imageinfo?.[0];
    const license = plain(image?.extmetadata?.LicenseShortName?.value);
    if (!image?.thumburl || !image.descriptionurl || !license) continue; // not on Commons or no licence: skip
    const artist = plain(image.extmetadata?.Artist?.value);
    photos.set(name, {
      uri: image.thumburl,
      credit: { artist: artist || 'Wikimedia Commons', license, url: image.descriptionurl },
    });
  }
  return photos;
}
