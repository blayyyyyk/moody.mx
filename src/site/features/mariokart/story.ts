// Copy for the MarI/O Kart feature, written for readers outside machine learning. Every claim and number
// comes from Blake's Statement of Purpose (CMU, Dec 2026) or the marIOkart repository's reports.

export const LINKS = {
  repo: 'https://github.com/blayyyyyk/marIOkart',
  video: 'https://youtu.be/4dDEzTr_Bko',
  snake: '/projects/snake-ml/',
  paper: '/#publications',
};

export const QUESTION =
  'How far can minimal spatial representations scale in complex 3D physical navigation once optimization bottlenecks are addressed?';

export const QUESTION_PLAIN =
  'Snake-ML showed that a handful of distance readings can steer a snake around a flat board, until the board grew extra dimensions and learning stalled. MarI/O Kart hands the same kind of small, local senses to a kart in Mario Kart DS, with real 3D physics and expert human runs to measure against, and gives it a far better teacher.';

export interface Tile {
  title: string;
  body: string;
  stat?: string;
  span: [number, number];
  art: 'months' | 'pixels' | 'middle' | 'snake' | 'dims' | 'kart' | 'hatch' | 'stray' | 'laps' | 'strip' | 'times' | 'receipt';
  link?: { href: string; label: string };
}

export const TILES: Tile[] = [
  {
    title: 'Months, not millions',
    body: 'People earn a driver’s license after a handful of lessons. Self-driving systems train on millions of examples over years.',
    stat: 'months vs. millions',
    span: [2, 1],
    art: 'months',
  },
  {
    title: 'Too much, too little',
    body: 'Raw pixels let a learner fixate on lighting, textures or exact positions. Strip away too much and it can’t see what it needs.',
    span: [1, 1],
    art: 'pixels',
  },
  {
    title: 'The middle ground',
    body: 'The question under everything: how little spatial information does an agent need to find its way?',
    span: [1, 1],
    art: 'middle',
  },
  {
    title: 'Snake-ML: local cues only',
    body: 'The first experiment gave a snake nothing but its distances to nearby walls and food, measured from its own point of view, and trained small networks with genetic algorithms.',
    span: [1, 2],
    art: 'snake',
    link: { href: '/projects/snake-ml/', label: 'Read the Snake-ML story →' },
  },
  {
    title: '2D yes, more dimensions no',
    body: 'It learned on a flat board. Past two dimensions, learning stalled. Was the optimizer to blame, or the senses?',
    stat: '2D ✓  N>2 ✗',
    span: [1, 1],
    art: 'dims',
    link: { href: '/projects/snake-ml/#fig-snake-bench', label: 'Why it stalled →' },
  },
  {
    title: 'Same senses, new world',
    body: 'MarI/O Kart keeps the compact distance senses and moves them into Mario Kart DS: continuous 3D physics, and freely available expert runs to compare against.',
    span: [2, 1],
    art: 'kart',
  },
  {
    title: 'Evolution stalls',
    body: 'Genetic algorithms made no meaningful progress however the network changed: deeper, more parameters, dropout, recurrent or 1D convolution. Model size wasn’t the problem.',
    span: [1, 1],
    art: 'hatch',
  },
  {
    title: 'Copying experts stalls',
    body: 'Learning from speedrunner recordings worked until the kart drifted somewhere the experts never went, then it stalled.',
    span: [1, 1],
    art: 'stray',
  },
  {
    title: 'PPO finishes the race',
    body: 'Proximal Policy Optimization completed all three laps. The optimizer had been the bottleneck, and the small senses were enough to race.',
    stat: '3 / 3 laps',
    span: [1, 1],
    art: 'laps',
  },
  {
    title: 'The ceiling',
    body: 'Compared with expert runs at the same point in the race, 95% of the agent’s slowdowns came on curved or winding stretches, which are only 33% of the track. Reshaping the one set of senses around speed made overall progress worse.',
    stat: '95% on 33%',
    span: [2, 1],
    art: 'strip',
  },
  {
    title: 'A driver for every bend',
    body: 'Instead of one bigger network, a hierarchy: polynomial spline coefficients describe the road ahead and hand control to specialist sub-policies, each with its own minimal senses. On Figure-8 Circuit it finished within 11 seconds of the human world record.',
    stat: '1:27 vs 1:16',
    span: [2, 2],
    art: 'times',
  },
  {
    title: 'Since then',
    body: 'Newer runs reach 85.103 s, and an imitation policy matches a speedrunner’s 74.872 s line, but one nudge knocks it off course. Fast once is not yet robust.',
    stat: '85.103 s',
    span: [2, 1],
    art: 'receipt',
  },
];

export const HYPOTHESIS =
  'Keep the compact 3D distance senses exactly as they are, swap genetic algorithms for a stronger optimizer, and the kart should learn to race. Racing should then expose where a single minimal representation finally runs out of road.';

export const STATIONS = [
  { id: 'emulator', title: 'DS emulator', body: 'DeSmuME runs the real game, two frames per decision.' },
  { id: 'memory', title: 'Memory reader', body: 'Reads the kart straight from RAM instead of looking at the screen. The DS stores positions as fixed-point numbers, divided by 4096.' },
  { id: 'senses', title: 'Senses', body: 'A short list of numbers, all relative to the kart.' },
  { id: 'policy', title: 'Policy', body: 'A small neural network trained with PPO picks the next button combination.' },
  { id: 'buttons', title: 'Buttons', body: 'Accelerate, steer left or right, hop into a drift, or release it.' },
];

export const SENSES = [
  { label: 'Speed', fig: null },
  { label: 'Facing', fig: null },
  { label: 'Drift charge', fig: 'fig-slip' },
  { label: 'Wall rays ×3', fig: 'fig-rays' },
  { label: 'Same-floor filter', fig: 'fig-bridge' },
  { label: 'Next gates ×3', fig: 'fig-gate' },
  { label: 'Bend ahead ×3', fig: 'fig-bend' },
  { label: 'Slip', fig: 'fig-slip' },
] as const;

export const SETUP = [
  ['Track', 'Figure-8 Circuit'],
  ['Race', 'Three laps, time trial'],
  ['Score', 'Cumulative progress around the race'],
  ['Senses', 'The compact 3D distance set, held fixed'],
  ['Compared against', 'Expert speedrunner trajectories'],
  ['Engine', 'DeSmuME, memory read directly'],
] as const;

export const ABLATIONS = [
  { method: 'Genetic algorithm', variant: 'Deeper network', outcome: 'none' },
  { method: 'Genetic algorithm', variant: 'More parameters', outcome: 'none' },
  { method: 'Genetic algorithm', variant: 'Dropout', outcome: 'none' },
  { method: 'Genetic algorithm', variant: 'Recurrent network', outcome: 'none' },
  { method: 'Genetic algorithm', variant: '1D convolution', outcome: 'none' },
  { method: 'Supervised learning', variant: 'Speedrunner recordings', outcome: 'stall' },
  { method: 'PPO', variant: 'Same senses', outcome: 'finish' },
] as const;

export const SINCE = [
  {
    figure: '85.103 s',
    title: 'Best reinforcement-learning race',
    note: 'The last 0.378 s came from five hand-placed corrections, and it passed 3 of 9 robustness tests.',
  },
  {
    figure: '74.872 s',
    title: 'Imitation policy',
    note: 'Reproduces a speedrunner’s 74.871 s line input for input, but a single one-frame nudge and it fails to finish.',
  },
  {
    figure: '43 / 80',
    title: 'Audit, 30 Oct 2026',
    note: 'Inputs that were stuck at zero, and training and evaluation reading the controller differently. Fixes are in progress.',
  },
];

export const CENTRAL =
  'When is a single minimal spatial representation sufficient, and how can we determine when an environment demands richer, task-specific spatial structure?';

export const LAVALLE =
  'It echoes Steven LaValle’s theory of information spaces: what is the least an agent must sense to act, and when can it skip estimating the full state of the world?';
