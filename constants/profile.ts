import { CURRENT_USER } from '@/constants/chats';
import { type NewsPost } from '@/constants/news';
import { SAMPLE_VIDEOS } from '@/constants/sample-videos';

const author = {
  source: CURRENT_USER.name,
  handle: CURRENT_USER.username,
  authorId: 'me',
  initials: CURRENT_USER.initials,
  color: CURRENT_USER.color,
  verified: CURRENT_USER.verified,
};

export const PROFILE_POSTS: NewsPost[] = [
  {
    id: 'me-ai-editors',
    ...author,
    time: '3d',
    headline: 'Yaba studios are testing AI tools that cut night shifts for editors',
    summary:
      'A local lab is drafting captions and rough cuts with three Nollywood houses. The goal is speed, not replacing the cutting room.',
    body: 'Editors in Yaba began a pilot with software that drafts captions and suggests cut points. Producers said it will not replace the cutting room, but it may shorten night shifts on series work.',
    image: 'https://picsum.photos/seed/yabaai/900/640',
    video: SAMPLE_VIDEOS.city,
    category: 'tech',
    pinned: true,
    likes: 1240,
    comments: 86,
    shares: 54,
  },
  {
    id: 'me-lagos-bridge',
    ...author,
    time: '5d',
    headline: 'What the new Third Mainland Bridge plan means for morning traffic',
    summary:
      'Staggered movement starts Monday. Heavy vehicles drop out of the peak window, and extra BRT trips fill the gap.',
    body: 'Lagos State announced a staggered movement plan on the Third Mainland Bridge starting next Monday.',
    image: 'https://picsum.photos/seed/lagosbridge/1200/720',
    category: 'nigeria',
    likes: 860,
    comments: 41,
    shares: 33,
  },
  {
    id: 'me-fintech',
    ...author,
    time: '1w',
    headline: 'A $40m round, and the West Africa corridor gets more crowded',
    summary:
      'Payments, licences, and support teams are the plan. Keeping fees low after expansion is the harder part.',
    body: 'A Lagos-based payments startup closed a $40 million Series B led by regional investors.',
    image: 'https://picsum.photos/seed/fintechlagos/900/640',
    category: 'business',
    likes: 540,
    comments: 22,
    shares: 19,
  },
];

export type ProfileReply = {
  id: string;
  time: string;
  replyTo: string;
  text: string;
  likes: number;
  comments: number;
};

export const PROFILE_REPLIES: ProfileReply[] = [
  {
    id: 'r1',
    time: '12h',
    replyTo: '@techtoday',
    text: 'This is the right test: keep editors in the room, let the model handle the first pass.',
    likes: 86,
    comments: 11,
  },
  {
    id: 'r2',
    time: '2d',
    replyTo: '@worldgist',
    text: 'If the BRT extra trips actually show up, this plan will stick. Signage is the weak point.',
    likes: 54,
    comments: 7,
  },
  {
    id: 'r3',
    time: '4d',
    replyTo: '@bizdaily',
    text: 'Holding the rate is fine. Small firms still cannot borrow. That is the story.',
    likes: 31,
    comments: 4,
  },
];
