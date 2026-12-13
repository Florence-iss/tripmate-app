import type { ImageSourcePropType } from 'react-native';

/**
 * Famous places for the home page's rotating cards. Photos are from Wikimedia Commons under free licences
 * (CC BY / CC BY-SA), cropped and shrunk for the website; the licences ask us to show each photo's credit and
 * licence, which the cards do. Tapping a card fills in the planner with `city` and `country`.
 */
export type PhotoCredit = { artist: string; license: string; url: string };

export type FamousPlace = {
  key: string;
  city: string; // what goes into the planner
  country: string;
  name: string; // what the card shows, e.g. "Bali" for Ubud
  blurb: string;
  photo: ImageSourcePropType;
  credit: PhotoCredit;
};

/** The big photo at the top of the home page: the Lauterbrunnen valley, Switzerland. */
export const HERO_PHOTO: ImageSourcePropType = require('../assets/places/hero.jpg');
export const HERO_CREDIT: PhotoCredit = { artist: "Ximonic (Simo Räsänen)", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Lauterbrunnental_from_M%C3%A4nnlichen,_Bern,_Switzerland,_2012_August.jpg" };

export const FAMOUS_PLACES: FamousPlace[] = [
  {
    key: 'kyoto',
    city: "Kyoto",
    country: "Japan",
    name: "Kyoto",
    blurb: "Thousands of orange torii gates, temples and tea houses.",
    photo: require('../assets/places/kyoto.jpg'),
    credit: { artist: "Paul Vlaar", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:KyotoFushimiInariLarge.jpg" },
  },
  {
    key: 'santorini',
    city: "Santorini",
    country: "Greece",
    name: "Santorini",
    blurb: "Blue domes, white villages and sunsets over the sea.",
    photo: require('../assets/places/santorini.jpg'),
    credit: { artist: "Giles Laurent", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:1000_Three_domes_of_Oia_in_Santorini_Photo_by_Giles_Laurent.jpg" },
  },
  {
    key: 'krabi',
    city: "Krabi",
    country: "Thailand",
    name: "Krabi",
    blurb: "Limestone cliffs, long-tail boats and quiet beaches.",
    photo: require('../assets/places/krabi.jpg'),
    credit: { artist: "kallerna", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Long-tail_boat_in_Railay.jpg" },
  },
  {
    key: 'paris',
    city: "Paris",
    country: "France",
    name: "Paris",
    blurb: "The Eiffel Tower, the Seine and café evenings.",
    photo: require('../assets/places/paris.jpg'),
    credit: { artist: "Getfunky Paris", license: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Eiffel_Tower_and_Pont_Alexandre_III_at_night.jpg" },
  },
  {
    key: 'ubud',
    city: "Ubud",
    country: "Indonesia",
    name: "Bali",
    blurb: "Green rice terraces, jungle temples and yoga mornings.",
    photo: require('../assets/places/ubud.jpg'),
    credit: { artist: "Vyacheslav Argenberg", license: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Rice_terraces,_Bali.jpg" },
  },
  {
    key: 'interlaken',
    city: "Interlaken",
    country: "Switzerland",
    name: "Interlaken",
    blurb: "Alpine lakes, mountain trains and snowy peaks.",
    photo: require('../assets/places/interlaken.jpg'),
    credit: { artist: "Kabelleger / David Gubler", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:ZB_Interregio_mit_HGe_101_bei_Niederried.jpg" },
  },
  {
    key: 'seoul',
    city: "Seoul",
    country: "South Korea",
    name: "Seoul",
    blurb: "Royal palaces, street food and neon nights.",
    photo: require('../assets/places/seoul.jpg'),
    credit: { artist: "Frank Schulenburg", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Gyeonghoeru_(Royal_Banquet_Hall)_at_Gyeongbokgung_Palace,_Seoul.jpg" },
  },
  {
    key: 'rio',
    city: "Rio de Janeiro",
    country: "Brazil",
    name: "Rio de Janeiro",
    blurb: "Golden beaches below green mountains and Sugarloaf.",
    photo: require('../assets/places/rio.jpg'),
    credit: { artist: "Donatas Dabravolskas", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Boca_da_Ba%C3%ADa_de_Guanabara_e_orlas_artificiais_-_Parque_do_Flamengo,_Fortes_Hist%C3%B3ricos_de_Niter%C3%B3i,_Monumento_Natural_do_P%C3%A3o_de_A%C3%A7%C3%BAcar,_orla_mar%C3%ADtima_de_Copacabana_-_Rio_de_Janeiro_-_20240623064031.jpg" },
  },
  {
    key: 'reykjavik',
    city: "Reykjavik",
    country: "Iceland",
    name: "Reykjavik",
    blurb: "Day trips to Kirkjufell, waterfalls and the northern lights.",
    photo: require('../assets/places/reykjavik.jpg'),
    credit: { artist: "Jakub Hałun", license: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Kirkjufell,_Iceland,_20240714_1631_0713.jpg" },
  },
  {
    key: 'sydney',
    city: "Sydney",
    country: "Australia",
    name: "Sydney",
    blurb: "The Opera House, harbour ferries and surf beaches.",
    photo: require('../assets/places/sydney.jpg'),
    credit: { artist: "DXR", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:North_view_of_Sydney_Opera_House,_the_Rocks_and_Sydney_CBD_20230223_1.jpg" },
  },
  {
    key: 'istanbul',
    city: "Istanbul",
    country: "Turkey",
    name: "Istanbul",
    blurb: "Hagia Sophia, bazaars and the Bosphorus between two continents.",
    photo: require('../assets/places/istanbul.jpg'),
    credit: { artist: "Arild Vågen", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Hagia_Sophia_Mars_2013.jpg" },
  },
  {
    key: 'halong',
    city: "Ha Long",
    country: "Vietnam",
    name: "Ha Long Bay",
    blurb: "Emerald water and thousands of limestone islands.",
    photo: require('../assets/places/halong.jpg'),
    credit: { artist: "Steven C. Price", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Ha-Long-Bay3.jpg" },
  },
  {
    key: 'queenstown',
    city: "Queenstown",
    country: "New Zealand",
    name: "Queenstown",
    blurb: "Lake Wakatipu, mountains and adventure sports.",
    photo: require('../assets/places/queenstown.jpg'),
    credit: { artist: "Avenue", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Lake_Wakatipu_from_Queenstown_gondola.jpg" },
  },
];

/** A photo banner at the top of a page, with its title and tagline. */
export type PageBannerInfo = { title: string; tagline: string; photo: ImageSourcePropType; credit: PhotoCredit };

const creditOf = (key: string) => FAMOUS_PLACES.find((p) => p.key === key)!.credit;

/** The photo banner of My trips (a wider crop of one of the famous-place photos). */
export const PAGE_BANNERS: Record<'trips', PageBannerInfo> = {
  trips: {
    title: 'MY TRIPS',
    tagline: 'Every trip you’ve saved, ready when you are',
    photo: require('../assets/places/banner-interlaken.jpg'),
    credit: creditOf('interlaken'),
  },
};

/** The top of the Packing page: camping above the clouds on Mount Rinjani, Lombok, at sunset. */
export const PACKING_PHOTO: { photo: ImageSourcePropType; credit: PhotoCredit } = {
  photo: require('../assets/places/packing-hero.jpg'),
  credit: {
    artist: 'Paxson Woelber',
    license: 'CC BY-SA 4.0',
    url: 'https://commons.wikimedia.org/wiki/File:Camping_above_the_clouds_at_Rinjani.jpg',
  },
};

/** The top of the Money page: a spice market with little price tags, Pointe-à-Pitre, Guadeloupe. */
export const MONEY_PHOTO: { photo: ImageSourcePropType; credit: PhotoCredit } = {
  photo: require('../assets/places/money-hero.jpg'),
  credit: {
    artist: 'KoS',
    license: 'CC BY-SA 3.0',
    url: 'https://commons.wikimedia.org/wiki/File:Epice_marche_Pointe_a_Pitre.JPG',
  },
};
