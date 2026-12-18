// One entry per narration turn. Cues are word phrases from that turn; they resolve to the
// aligned word time (src/data/<piece>.json), so the focus highlight moves with the voice.
// props: m = assets/<m>.glb, x/y/z position (Y up, +Z toward camera), r* rotation in degrees,
// s scale, at = entrance cue. cam: az/el in degrees, d = distance multiplier, t* = look-at.
const J = (x = 0, z = .2, o = {}) => ({ m: 'journal', x, z, ...o });
const LAMP = (x = -2.3, z = -1.3, o = {}) => ({ m: 'lamp', x, z, s: .85, ...o });
const PEN_WRITE = { m: 'pen', x: 1, z: .5, s: .55, rz: -32, rx: 12 };

export const SCENES = {};

SCENES.short1 = [
  {
    eyebrow: 'The journal method', head: 'Write it like it <em>already happened.</em>',
    card: 'Not a wish list',
    points: [['Not “I want.” Not “I hope.”', 'not i want'], ['Not “someday.”', 'not someday'], ['Open your journal', 'open your journal'], ['Date it three months out', 'date it three'], ['Write an ordinary page', 'then write the']],
    props: [J(0, .3), LAMP(-2.2, -1.5), { m: 'March', x: 1.9, z: -1.5, s: .75, ry: -12, at: 'date it three' }],
    write: { date: 'March 17', text: '', from: 'date it three', to: 'months from now' },
    cam: { el: 30, d: 1, ty: .8 },
  },
  {
    eyebrow: 'Three months from now', head: 'Write the <em>most ordinary</em> page.',
    card: 'The page',
    points: [['First full week, new role', 'today was my'], ['The commute feels normal', 'the commute'], ['You stopped asking…', 'notice what you'], ['…and started remembering', 'and started remembering']],
    set: 'none', props: [J(0, 0), PEN_WRITE],
    write: { date: 'March 17', text: 'Today was my first full week in the new role. The commute already feels normal.', from: 'today was my', to: 'feels normal' },
    cam: { el: 52, d: .62, ty: .2, tz: .25, drift: 4, push: .06 },
  },
  {
    eyebrow: 'Neville Goddard', head: 'Write from the end, <em>in the past tense.</em>',
    card: 'Why it works',
    points: [['Written from the end', 'you wrote from'], ['In the past tense', 'in the past tense'], ['Assume the wish fulfilled', 'neville goddard called'], ['The page doesn’t do the work', 'the page does not']],
    props: [{ m: 'law', x: -1.45, z: -.4, s: .72, ry: 14 }, J(1.25, .55, { s: .72, ry: -10 }), { m: 'mug', x: 2.2, z: -1.6, s: .8 }],
    write: { date: 'March 17', text: 'Today was my first full week in the new role. The commute already feels normal.', from: 0, to: .01 },
    cam: { el: 34, d: .95, ty: .6 },
  },
  {
    eyebrow: 'Then', head: 'Close the book. <em>Live from it.</em>',
    card: 'The state does the work',
    points: [['The page puts you in the state', 'the page puts'], ['Write the page', 'write the page'], ['Close the book', 'then close'], ['Live from it', 'and live from']],
    props: [J(.3, .4, { s: .85, out: 'then close' }), { m: 'book', x: .4, z: .4, s: .9, ry: -14, at: 'then close' }, LAMP(-2.2, -1.2), { m: 'mug', x: 2.2, z: -1.3, s: .8 }],
    moon: true,
    cam: { el: 26, d: .95, ty: .9 },
  },
];

const PHONE_UP = (x = 0, z = .5, o = {}) => [{ m: 'stand', x, z: z - .55, s: .9, ...(o.stand || {}) }, { m: 'phone', x, y: 1.12, z, rx: 68, ...o }];

SCENES.short2 = [
  {
    eyebrow: 'The voice note', head: 'Leave yourself a message <em>from the future.</em>',
    card: 'Record it',
    points: [['Open your voice recorder', 'open your voice'], ['A message from the future', 'leave yourself a'], ['Not a wish list', 'not a wish'], ['A thank-you, after the fact', 'a thank you']],
    props: [...PHONE_UP(.2, .5), LAMP(-2.3, -1.2), { m: 'mug', x: 2.1, z: -.9, s: .8 }],
    phone: { mode: 'rec', title: 'Note from after' },
    bubbles: [{ text: 'Hey. It worked.', at: 'hey it worked', x: .2, y: 3.6, z: .5, w: 3.8 }],
    cam: { el: 18, d: .95, ty: 1.3 },
  },
  {
    eyebrow: 'The message', head: '“I signed it before my <em>coffee went cold.</em>”',
    card: 'Say one detail',
    points: [['The letter came this morning', 'the letter came'], ['Signed before the coffee cooled', 'and i signed'], ['Thank you for not giving up', 'thank you for']],
    props: [{ m: 'letter', x: -.6, z: .3, s: .95, ry: 8 }, { m: 'mug', x: 1.6, z: -1, s: .9, at: 'before my coffee' }, { m: 'phone', x: 1.65, z: 1.0, s: .8, ry: -18 }],
    phone: { mode: 'rec', title: 'Note from after' },
    cam: { el: 40, d: .9, ty: .5 },
  },
  {
    eyebrow: 'Tonight', head: 'Play it back <em>before sleep.</em>',
    card: 'Listen back',
    points: [['Play it back tonight', 'play it back'], ['In the drowsy state', 'in that drowsy'], ['Like news that already happened', 'and listen the way'], ['In the message, it has', 'because in the message']],
    set: 'none', props: [{ m: 'bed', x: 0, z: 0, ry: -20, s: 1.1 }, { m: 'phone', x: .9, y: .95, z: .25, s: .55, ry: -30 }],
    phone: { mode: 'play', title: 'Note from after', len: 11 },
    moon: true,
    cam: { el: 36, d: .85, ty: .7, az: -8 },
  },
  {
    eyebrow: 'Neville Goddard', head: 'Don’t think <em>of</em> it. Think <em>from</em> it.',
    card: 'Out loud',
    points: [['Not thinking of your desire', 'you do not think'], ['Thinking from it', 'you think from it'], ['Your voice, in the past tense', 'your voice speaking'], ['Thinking from it, out loud', 'is thinking from it']],
    props: [{ m: 'law', x: -1.5, z: .2, s: .7, ry: 16 }, ...PHONE_UP(1.4, .5), LAMP(-2.3, -1.6, { s: .75 })],
    phone: { mode: 'play', title: 'Note from after', len: 10 },
    source: 'Neville Goddard · think from the end',
    cam: { el: 20, d: .95, ty: 1.2 },
  },
];

const SRC = 'Neville Goddard · The Law and the Promise (1961)';
const SHOP = (o = {}) => [{ m: 'shelf', x: -.3, z: -1.6, s: .95 }, { m: 'counter', x: 1.6, z: .7, s: .8, ry: -15 },
  { m: 'salesman', x: 1.75, z: -.3, s: 1.0, ...(o.salesman || {}) }, { m: 'fb', x: -1.3, z: 1.4, s: 1.0, ry: 30, ...(o.fb || {}) }];

SCENES.short3 = [
  {
    eyebrow: 'The Law and the Promise', head: 'He imagined a conversation. <em>The world answered.</em>',
    card: 'F.B.’s wish',
    points: [['A conversation, imagined', 'a man once'], ['From Neville’s 1961 book', 'in neville goddard'], ['A student called F.B.', 'a student called'], ['A record out of print since June', 'wanted a recording']],
    props: [{ m: 'law', x: -1.5, z: .1, s: .72, ry: 18 }, { m: 'vinyl', x: 1.3, z: .5, s: .95, spin: .9 }, { m: 'June', x: 1.6, z: -1.6, s: .7, ry: -14, at: 'since june' }],
    source: SRC, cam: { el: 30, ty: .8 },
  },
  {
    eyebrow: 'In imagination', head: 'He walked into the shop <em>in his mind.</em>',
    card: 'The imagined scene',
    points: [['Every store: “Unavailable.”', 'every store said'], ['He lay down and imagined', 'so he lay'], ['“Do you have it?”', 'do you have it'], ['“Yes, I have.”', 'yes i have']],
    set: 'none', props: SHOP(),
    bubbles: [{ text: 'Do you have it?', at: 'do you have it', x: -1.6, y: 3.0, z: 1.4, w: 3.4 }, { text: 'Yes, I have.', at: 'yes i have', x: 1.9, y: 3.4, z: -.3, w: 3.2 }],
    cam: { el: 16, d: 1.05, ty: 1.8 },
  },
  {
    eyebrow: 'That afternoon', head: 'The salesman said no. <em>Then he looked up.</em>',
    card: 'In the flesh',
    points: [['Repeated until it felt real', 'he repeated the'], ['Went to the shop', 'that afternoon he'], ['The salesman said no', 'the salesman said no'], ['The album, on a top shelf', 'but as f']],
    set: 'none', props: [...SHOP({ fb: { ry: 160, x: -1.0, z: 1.2 } }), { m: 'album', x: .4, y: 3.25, z: -.9, s: .52, rx: 78, at: 'spotted the album', bob: .05 }],
    bubbles: [{ text: 'No.', at: 'the salesman said no', x: 1.9, y: 3.2, z: -.3, w: 1.6 }],
    cam: { el: 12, d: 1.05, ty: 2.1 },
  },
  {
    eyebrow: 'The point', head: 'The scene changed. <em>The result didn’t.</em>',
    card: 'Remember',
    points: [['Not exactly as he built it', 'the scene did'], ['It rarely does', 'it rarely'], ['The result did', 'the result did']],
    props: [{ m: 'album', x: -.7, z: .1, s: .8, ry: 12 }, { m: 'vinyl', x: 1.6, z: .9, s: .75, spin: .8, y: .1 }, LAMP(-2.3, -1.5, { s: .75 })],
    moon: true, cam: { el: 32, ty: .7 },
  },
];

SCENES.short4 = [
  {
    eyebrow: 'The Law and the Promise', head: 'Rented in <em>less than a day.</em>',
    card: 'Her result',
    points: [['Her city apartment, rented', 'she rented out'], ['In less than a day', 'in less than'], ['Without a single ad', 'without placing'], ['A story Neville recorded', 'her story is']],
    set: 'snow', props: [{ m: 'apartment', x: -.8, z: -.4, s: .95 }, { m: 'law', x: 1.7, z: .9, s: .55, ry: -20, at: 'her story is' }],
    source: SRC, moon: true, cam: { el: 18, ty: 1.6 },
  },
  {
    eyebrow: 'The problem', head: 'The rental season <em>was over.</em>',
    card: 'What she needed',
    points: [['Summer rentals: season over', 'the season for'], ['A tenant before she could leave', 'and she needed'], ['Sleep as if already there', 'neville told her']],
    set: 'snow', props: [{ m: 'apartment', x: -1.4, z: -.2, s: .85 }, { m: 'cottage', x: 1.5, z: -.6, s: .75, at: 'her country home' }],
    moon: true, cam: { el: 18, ty: 1.4 },
  },
  {
    eyebrow: 'That night', head: 'She slept <em>in the country house.</em>',
    card: 'In imagination',
    points: [['In her city bed', 'lying in her'], ['She pictured the country house', 'she pictured'], ['The fresh country air', 'she smelled'], ['Asleep, already there', 'she fell asleep']],
    set: 'none', props: [{ m: 'bed', x: -.6, z: .8, s: .9, ry: -25 }, { m: 'cottage', x: 1.3, z: -2.2, s: .9, at: 'she pictured', bob: .06 }],
    moon: true, cam: { el: 26, ty: 1.0 },
  },
  {
    eyebrow: 'The next day', head: 'A tenant <em>appeared.</em>',
    card: 'The result',
    points: [['The right tenant, next day', 'the next day'], ['Moving in that very day', 'and asked to'], ['She didn’t chase the result', 'she did not chase'], ['She moved, in imagination', 'she moved in']],
    set: 'snow', props: [{ m: 'apartment', x: -1.2, z: -.5, s: .85 }, { m: 'fb', x: .3, z: .9, s: .85, ry: -20, at: 'a tenant appeared' }, { m: 'cottage', x: 1.7, z: -.4, s: .65, at: 'she moved in' }],
    lights: { at: 'a tenant appeared', on: true },
    moon: true, cam: { el: 18, ty: 1.4 },
  },
  {
    eyebrow: 'Tonight', head: 'Sleep <em>from the end.</em>',
    card: 'Tonight',
    points: [['Sleep from the end', 'sleep from']],
    set: 'none', props: [{ m: 'bed', x: 0, z: .3, s: .95, ry: -20 }, LAMP(-2.2, -1.2, { s: .8 })],
    moon: true, cam: { el: 28, ty: .9 },
  },
];
