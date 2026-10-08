import { SAMPLE_VIDEOS } from '@/constants/sample-videos';

export const NEWS_CATEGORIES = [
  { id: 'for-you', label: 'For you' },
  { id: 'trending', label: 'Trending' },
  { id: 'nigeria', label: 'Nigeria' },
  { id: 'world', label: 'World' },
  { id: 'business', label: 'Business' },
  { id: 'tech', label: 'Tech' },
  { id: 'sports', label: 'Sports' },
] as const;

export type NewsCategoryId = (typeof NEWS_CATEGORIES)[number]['id'];

export type PostAudience = 'public' | 'followers' | 'private';

export type PostPoll = {
  options: string[];
  votes: number[];
  votedIndex?: number;
};

export type PostEvent = {
  title: string;
  date: string;
  place: string;
};

export type PostKind = 'post' | 'reply' | 'repost' | 'quote';

export type NewsPost = {
  id: string;
  source: string;
  handle: string;
  authorId: string;
  initials: string;
  color: string;
  verified?: boolean;
  time: string;
  headline: string;
  summary: string;
  body: string;
  /** Medium / feed-sized image (preview). */
  image?: string;
  /** Small image for grids and placeholders. */
  imageThumb?: string;
  /** Highest-res image for detail / lightbox. */
  imageFull?: string;
  video?: string;
  videoPoster?: string;
  location?: string;
  audience?: PostAudience;
  poll?: PostPoll;
  event?: PostEvent;
  category: Exclude<NewsCategoryId, 'for-you'>;
  trending?: boolean;
  featured?: boolean;
  likes: number;
  /** True when the signed-in viewer already liked this post or comment. */
  viewerLiked?: boolean;
  comments: number;
  shares: number;
  pinned?: boolean;
  kind?: PostKind;
  createdAt?: string;
  rankScore?: number;
  avatarUri?: string;
  hashtags?: string[];
  mentions?: { id: string; handle: string }[];
  quoteOf?: NewsPost;
  repostOf?: NewsPost;
  replyToId?: string;
};

export const NEWS: NewsPost[] = [
  {
    id: 'lagos-traffic',
    source: 'Worldgist',
    handle: '@worldgist',
    authorId: 'worldgist',
    initials: 'WG',
    color: '#7B4DFF',
    verified: true,
    time: '2h',
    headline: 'Lagos introduces new traffic plan for the Third Mainland Bridge',
    summary:
      'The state government says the new schedule will ease morning congestion for commuters heading into the island.',
    body: 'Lagos State announced a staggered movement plan on the Third Mainland Bridge starting next Monday. Officials say heavy vehicles will be limited during peak hours, while extra BRT trips will cover the same corridor.\n\nTransport unions welcomed the move but asked for clearer signage and more marshals in the first two weeks. Commuters told Worldgist they want the change to last beyond the trial period.',
    image: 'https://picsum.photos/seed/lagosbridge/1200/720',
    category: 'nigeria',
    trending: true,
    featured: true,
    likes: 1240,
    comments: 85,
    shares: 120,
  },
  {
    id: 'fintech-round',
    source: 'Tech Today',
    handle: '@techtoday',
    authorId: 'techtoday',
    initials: 'TT',
    color: '#0EA5E9',
    verified: true,
    time: '4h',
    headline: 'Nigerian fintech raises $40m to expand across West Africa',
    summary: 'The company plans to add payments and savings tools in Ghana and Côte d’Ivoire this year.',
    body: 'A Lagos-based payments startup closed a $40 million Series B led by regional investors. Leadership said the round will fund licences, customer support, and local partnerships.\n\nAnalysts note that competition is heating up as more wallets chase the same cross-border corridor. The firm still has to prove it can keep fees low after expansion.',
    image: 'https://picsum.photos/seed/fintechlagos/900/640',
    video: SAMPLE_VIDEOS.escape,
    category: 'tech',
    trending: true,
    likes: 860,
    comments: 41,
    shares: 73,
  },
  {
    id: 'super-eagles',
    source: 'Sports Zone',
    handle: '@sportszone',
    authorId: 'sportszone',
    initials: 'SZ',
    color: '#16A34A',
    verified: true,
    time: '5h',
    headline: 'Super Eagles hold camp in Uyo ahead of World Cup qualifier',
    summary: 'The technical crew named a 25-man squad with several Europe-based players returning.',
    body: 'Nigeria’s senior men’s team arrived in Uyo for a short camp before Saturday’s qualifier. The coach asked supporters to fill the Godswill Akpabio Stadium and keep pressure on the visitors.\n\nTwo uncapped midfielders made the list after strong club form. Training is closed to the public until Friday’s open session.',
    image: 'https://picsum.photos/seed/eaglesuyo/900/640',
    video: SAMPLE_VIDEOS.fun,
    category: 'sports',
    trending: true,
    likes: 2100,
    comments: 164,
    shares: 198,
  },
  {
    id: 'oil-prices',
    source: 'Worldgist',
    handle: '@worldgist',
    authorId: 'worldgist',
    initials: 'WG',
    color: '#7B4DFF',
    verified: true,
    time: '6h',
    headline: 'Oil steadies as OPEC+ keeps output unchanged',
    summary: 'Markets watched the meeting closely after a week of mixed signals on demand from Asia.',
    body: 'OPEC+ left production targets in place, sending a modest lift through energy stocks. Traders said the decision was widely expected after last month’s surprise cut talk faded.\n\nNigeria’s budget office said the stable band helps planning, though theft and downtime still weigh on actual barrels exported.',
    image: 'https://picsum.photos/seed/oilmarket/900/640',
    category: 'business',
    likes: 540,
    comments: 22,
    shares: 31,
  },
  {
    id: 'sahel-talks',
    source: 'World Desk',
    handle: '@worlddesk',
    authorId: 'worlddesk',
    initials: 'WD',
    color: '#F59E0B',
    verified: true,
    time: '8h',
    headline: 'West African leaders meet on security and trade routes',
    summary: 'Talks in Abuja focused on border posts, food movement, and joint patrols.',
    body: 'Heads of government from the region gathered in Abuja for a closed session on security along key trade corridors. A communique promised faster clearance at selected borders and more shared intelligence.\n\nCivil society groups asked for civilian protection to sit beside the military language. The next meeting is scheduled for Accra.',
    image: 'https://picsum.photos/seed/abujatalks/900/640',
    category: 'world',
    likes: 390,
    comments: 18,
    shares: 27,
  },
  {
    id: 'naira-note',
    source: 'Business Daily',
    handle: '@bizdaily',
    authorId: 'bizdaily',
    initials: 'BD',
    color: '#7C3AED',
    time: '9h',
    headline: 'CBN holds rate as inflation eases for a second month',
    summary: 'The bank said it wants to see a longer stretch of cooler prices before any cut.',
    body: 'The Central Bank of Nigeria left the benchmark rate unchanged. The governor pointed to food prices cooling in urban markets, while warning that energy costs could reverse the trend.\n\nBanks said lending to small firms remains tight. Analysts expect the next decision to stay on hold unless the naira swings sharply.',
    image: 'https://picsum.photos/seed/cbnrate/900/640',
    category: 'business',
    trending: true,
    likes: 710,
    comments: 54,
    shares: 44,
  },
  {
    id: 'ai-studio',
    source: 'Tech Today',
    handle: '@techtoday',
    authorId: 'techtoday',
    initials: 'TT',
    color: '#0EA5E9',
    verified: true,
    time: '11h',
    headline: 'Yaba studios roll out AI tools for Nollywood editors',
    summary: 'A local lab is testing captioning and rough-cut software with three production houses.',
    body: 'Editors in Yaba began a pilot with software that drafts captions and suggests cut points. Producers said it will not replace the cutting room, but it may shorten night shifts on series work.\n\nThe lab is training models on licensed Nigerian dialogue. A public beta is planned after the current trial.',
    image: 'https://picsum.photos/seed/yabaai/900/640',
    video: SAMPLE_VIDEOS.city,
    category: 'tech',
    likes: 480,
    comments: 36,
    shares: 29,
  },
  {
    id: 'afcon-draw',
    source: 'Sports Zone',
    handle: '@sportszone',
    authorId: 'sportszone',
    initials: 'SZ',
    color: '#16A34A',
    verified: true,
    time: '14h',
    headline: 'NPFL leaders keep the title race tight after weekend results',
    summary: 'A late goal in Abeokuta left the top three separated by two points.',
    body: 'The Nigeria Premier Football League title race stayed open after a dramatic finish in Abeokuta. The leaders dropped points, and the chasing pack moved within two.\n\nCrowds were strong despite the afternoon heat. The league said VAR training continues before the next midweek round.',
    image: 'https://picsum.photos/seed/npflmatch/900/640',
    video: SAMPLE_VIDEOS.street,
    category: 'sports',
    likes: 930,
    comments: 77,
    shares: 61,
  },
];

export const MORE_NEWS: NewsPost[] = [
  {
    id: 'lekki-rail',
    source: 'Worldgist',
    handle: '@worldgist',
    authorId: 'worldgist',
    initials: 'WG',
    color: '#7B4DFF',
    verified: true,
    time: '16h',
    headline: 'Blue Line extension timetable leaked ahead of Friday briefing',
    summary: 'Commuters could get two extra evening trips if the draft holds.',
    body: 'A working timetable for the Blue Line evening peak circulated among transport unions. Officials have not confirmed it, but staff at three stations said extra trains are already being tested after 7pm.\n\nRiders asked for clearer platform screens. LAMATA said a public note will follow the Friday briefing.',
    image: 'https://picsum.photos/seed/blueline/1200/720',
    category: 'nigeria',
    trending: true,
    likes: 680,
    comments: 49,
    shares: 38,
  },
  {
    id: 'accra-port',
    source: 'World Desk',
    handle: '@worlddesk',
    authorId: 'worlddesk',
    initials: 'WD',
    color: '#F59E0B',
    verified: true,
    time: '18h',
    headline: 'Tema port cuts container wait times after night-shift trial',
    summary: 'Trucks spent six hours less in the queue during the first week.',
    body: 'Ghana’s ports authority said a night-shift pilot at Tema moved more boxes than the day window. Hauliers reported shorter waits, though paperwork still clustered at dawn.\n\nLagos traders who ship through Accra said the change could ease costs if it lasts past the trial.',
    image: 'https://picsum.photos/seed/temaport/900/640',
    category: 'world',
    likes: 310,
    comments: 14,
    shares: 19,
  },
  {
    id: 'naira-apps',
    source: 'Business Daily',
    handle: '@bizdaily',
    authorId: 'bizdaily',
    initials: 'BD',
    color: '#7C3AED',
    time: '19h',
    headline: 'Payment apps add naira savings pots after CBN guidance',
    summary: 'Wallets will show interest on locked balances from next month.',
    body: 'Three major wallets said they will offer short savings pots after the central bank clarified how interest can sit on stored value. The products are capped and will not replace bank deposits.\n\nConsumer groups want clearer exit fees before launch.',
    image: 'https://picsum.photos/seed/nairapots/900/640',
    category: 'business',
    likes: 455,
    comments: 33,
    shares: 28,
  },
  {
    id: 'drone-farm',
    source: 'Tech Today',
    handle: '@techtoday',
    authorId: 'techtoday',
    initials: 'TT',
    color: '#0EA5E9',
    verified: true,
    time: '21h',
    headline: 'Kaduna farms test drones for fertilizer and crop maps',
    summary: 'A local startup is flying 40 hectares a day with two licensed pilots.',
    body: 'Agronomists in Kaduna began a drone trial that maps nitrogen stress and drops fertilizer only where the canopy is thin. Farmers said the first week cut diesel used on boom sprayers.\n\nRegulators asked for night-flight limits near the airport corridor.',
    image: 'https://picsum.photos/seed/kadunadrone/900/640',
    video: SAMPLE_VIDEOS.fire,
    category: 'tech',
    trending: true,
    likes: 920,
    comments: 61,
    shares: 74,
  },
  {
    id: 'falcons-camp',
    source: 'Sports Zone',
    handle: '@sportszone',
    authorId: 'sportszone',
    initials: 'SZ',
    color: '#16A34A',
    verified: true,
    time: '22h',
    headline: 'Super Falcons open camp in Abeokuta with 23 names',
    summary: 'Two uncapped forwards earned a look after strong club form in Spain.',
    body: 'Nigeria’s senior women’s team assembled in Abeokuta for a short camp. The coach said the group will work on set pieces before a closed-door friendly.\n\nTickets for the open session go on sale Wednesday.',
    image: 'https://picsum.photos/seed/falconscamp/900/640',
    category: 'sports',
    likes: 1500,
    comments: 88,
    shares: 102,
  },
  {
    id: 'power-hours',
    source: 'Worldgist',
    handle: '@worldgist',
    authorId: 'worldgist',
    initials: 'WG',
    color: '#7B4DFF',
    verified: true,
    time: '1d',
    headline: 'Ikeja and Ibadan get longer supply windows this week',
    summary: 'DisCos published a four-day plan after gas deliveries improved.',
    body: 'Two distribution companies posted longer evening windows after more gas reached thermal plants. Households in parts of Ikeja and Ibadan reported lights past 10pm for the first time in a fortnight.\n\nThe regulator said the plan is not a promise of 24-hour supply.',
    image: 'https://picsum.photos/seed/ikejapower/900/640',
    category: 'nigeria',
    likes: 810,
    comments: 70,
    shares: 55,
  },
  {
    id: 'sahel-grain',
    source: 'World Desk',
    handle: '@worlddesk',
    authorId: 'worlddesk',
    initials: 'WD',
    color: '#F59E0B',
    verified: true,
    time: '1d',
    headline: 'Grain corridor from Kano to Niamey reopens for licensed trucks',
    summary: 'The first convoy left at dawn with customs escorts on both sides.',
    body: 'A limited grain corridor reopened after weeks of delay. Only licensed trucks with sealed loads are allowed through two posts. Traders said millet prices in Kano eased by late morning.\n\nAid groups asked for a civilian monitoring seat at the next review.',
    image: 'https://picsum.photos/seed/grainconvoy/900/640',
    category: 'world',
    likes: 275,
    comments: 21,
    shares: 16,
  },
  {
    id: 'market-ipo',
    source: 'Business Daily',
    handle: '@bizdaily',
    authorId: 'bizdaily',
    initials: 'BD',
    color: '#7C3AED',
    time: '1d',
    headline: 'Lagos bourse files for a mid-cap food distributor IPO',
    summary: 'The offer is aimed at pension funds and retail applications next quarter.',
    body: 'The Nigerian Exchange received papers for a food distribution group planning a mid-cap listing. Bankers said the book will open after harvest numbers land.\n\nAnalysts want a clearer picture of working-capital debt before pricing.',
    image: 'https://picsum.photos/seed/ngxipo/900/640',
    category: 'business',
    trending: true,
    likes: 390,
    comments: 19,
    shares: 24,
  },
  {
    id: 'pay-chip',
    source: 'Tech Today',
    handle: '@techtoday',
    authorId: 'techtoday',
    initials: 'TT',
    color: '#0EA5E9',
    verified: true,
    time: '2d',
    headline: 'Local chip lab demos tap-to-pay cards made in Abuja',
    summary: 'The prototype passed a closed test with two commercial banks.',
    body: 'A hardware lab in Abuja showed a tap-to-pay card assembled in-country. Two banks ran a closed merchant test in Garki. The team still imports the secure element.\n\nIf certification holds, a small production run is planned before year end.',
    image: 'https://picsum.photos/seed/abujachip/900/640',
    video: SAMPLE_VIDEOS.escape,
    category: 'tech',
    likes: 640,
    comments: 42,
    shares: 51,
  },
  {
    id: 'npfl-derby',
    source: 'Sports Zone',
    handle: '@sportszone',
    authorId: 'sportszone',
    initials: 'SZ',
    color: '#16A34A',
    verified: true,
    time: '2d',
    headline: 'Ibadan derby sells out after midweek winner in extra time',
    summary: 'Stewards added a second gate after queues wrapped the stadium.',
    body: 'Saturday’s Ibadan derby is a sell-out following a dramatic extra-time winner midweek. Club officials opened a second ticket gate and asked fans to arrive early.\n\nThe league repeated its VAR training note for the officials’ team.',
    image: 'https://picsum.photos/seed/ibadanderby/900/640',
    video: SAMPLE_VIDEOS.fun,
    category: 'sports',
    trending: true,
    likes: 1780,
    comments: 120,
    shares: 95,
  },
  {
    id: 'school-meals',
    source: 'Worldgist',
    handle: '@worldgist',
    authorId: 'worldgist',
    initials: 'WG',
    color: '#7B4DFF',
    verified: true,
    time: '2d',
    headline: 'School meal pilots expand to 40 more public primary sites',
    summary: 'Cooks will use local grains under a revised vendor list.',
    body: 'The school feeding office added 40 primary sites to a meal pilot. Menus lean on local grains and a shorter vendor list after last term’s delays.\n\nParents’ forums asked for published delivery times, not only menus.',
    image: 'https://picsum.photos/seed/schoolmeals/900/640',
    category: 'nigeria',
    likes: 520,
    comments: 37,
    shares: 29,
  },
  {
    id: 'climate-fund',
    source: 'World Desk',
    handle: '@worlddesk',
    authorId: 'worlddesk',
    initials: 'WD',
    color: '#F59E0B',
    verified: true,
    time: '3d',
    headline: 'Coastal cities join a shared flood-data desk before the rains',
    summary: 'Lagos, Accra, and Abidjan will publish the same alert format.',
    body: 'Three coastal cities agreed to share flood sensors and a common alert format before peak rains. Emergency desks will post the same colour codes.\n\nMeteorologists said the first joint drill is scheduled for next month.',
    image: 'https://picsum.photos/seed/flooddesk/900/640',
    category: 'world',
    likes: 410,
    comments: 25,
    shares: 33,
  },
];

const FEED_EXTRA = new Map<string, NewsPost>();

export const FEED_PAGE_SIZE = 5;
export const FEED_MAX_PAGES = 8;

function matchesFeedQuery(item: NewsPost, q: string) {
  if (!q) return true;
  return (
    item.headline.toLowerCase().includes(q) ||
    item.summary.toLowerCase().includes(q) ||
    item.source.toLowerCase().includes(q) ||
    item.body.toLowerCase().includes(q)
  );
}

function shuffleCatalog<T>(items: T[], seed: number) {
  const copy = [...items];
  let next = seed + 1;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    next = (next * 16807) % 2147483647;
    const j = next % (i + 1);
    const current = copy[i];
    copy[i] = copy[j];
    copy[j] = current;
  }
  return copy;
}

function freshnessLabel(generation: number, index: number) {
  if (generation <= 0) return undefined;
  const minutes = (generation * 4 + index) % 18;
  if (minutes === 0) return 'Just now';
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h`;
}

export function filterFeedCatalog(category: NewsCategoryId, query = '', generation = 0) {
  const q = query.trim().toLowerCase();
  const filtered = [...NEWS, ...MORE_NEWS].filter((item) => {
    if (category === 'trending' && !item.trending) return false;
    if (category !== 'for-you' && category !== 'trending' && item.category !== category) {
      return false;
    }
    return matchesFeedQuery(item, q);
  });
  if (!generation || q) return filtered;
  return shuffleCatalog(filtered, generation * 97 + category.length * 13);
}

function remixPost(base: NewsPost, page: number, index: number, generation: number): NewsPost {
  const stamp = `${generation}-${page}-${index}`;
  const hours = 16 + page * 6 + index;
  return {
    ...base,
    id: `${base.id}-feed-${stamp}`,
    featured: false,
    trending: false,
    time: hours < 24 ? `${hours}h` : `${Math.max(1, Math.floor(hours / 24))}d`,
    headline: page % 2 === 0 ? `${base.headline} — later update` : `Follow-up: ${base.headline}`,
    summary: `${base.summary} Fresh detail from overnight reporting.`,
    image: base.image
      ? `https://picsum.photos/seed/${base.id}${stamp}/900/640`
      : undefined,
    likes: Math.max(40, Math.round(base.likes * (0.42 + (index % 4) * 0.08))),
    comments: Math.max(4, Math.round(base.comments * 0.55)),
    shares: Math.max(3, Math.round(base.shares * 0.6)),
  };
}

export function feedPage(category: NewsCategoryId, query: string, page: number, generation = 0) {
  const catalog = filterFeedCatalog(category, query, generation);
  const start = (page - 1) * FEED_PAGE_SIZE;
  const unique = catalog.slice(start, start + FEED_PAGE_SIZE).map((item, index) => {
    const time = freshnessLabel(generation, start + index);
    return time ? { ...item, time } : item;
  });
  if (unique.length === FEED_PAGE_SIZE || query.trim()) {
    return unique;
  }
  const fill: NewsPost[] = [];
  if (!catalog.length) return unique;
  const need = FEED_PAGE_SIZE - unique.length;
  for (let i = 0; i < need; i += 1) {
    const base = catalog[(start + unique.length + i) % catalog.length];
    const next = remixPost(base, page, i, generation);
    FEED_EXTRA.set(next.id, next);
    fill.push(next);
  }
  return [...unique, ...fill];
}

export function formatCount(value: number) {
  const n = Number.isFinite(value) ? value : 0;
  if (n >= 1000) {
    const compact = n / 1000;
    const text = compact >= 10 ? compact.toFixed(0) : compact.toFixed(1).replace(/\.0$/, '');
    return `${text}K`;
  }
  return String(n);
}

export function getNewsById(id: string) {
  return NEWS.find((item) => item.id === id) ?? MORE_NEWS.find((item) => item.id === id) ?? FEED_EXTRA.get(id);
}

export function filterNews(category: NewsCategoryId, query = '') {
  const q = query.trim().toLowerCase();
  return NEWS.filter((item) => {
    if (category === 'trending' && !item.trending) return false;
    if (category !== 'for-you' && category !== 'trending' && item.category !== category) {
      return false;
    }
    if (!q) return true;
    return (
      item.headline.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.source.toLowerCase().includes(q)
    );
  });
}
