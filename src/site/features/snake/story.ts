import type { StoryTile } from '../common';

// Copy for the Snake-ML feature. Claims and numbers come from the paper (Moody, Kim, Kim and Haehn,
// Front. Bioinform. 6:1694775, 16 March 2026) and Blake's Statement of Purpose.

export const LINKS = {
  repo: 'https://github.com/blayyyyyk/snake-ml',
  doi: 'https://doi.org/10.3389/fbinf.2026.1694775',
  paper: '/#publications',
  kart: '/projects/mario-kart/',
  kartResults: '/projects/mario-kart/#fig-gap',
};

export const QUESTION =
  'Can an agent learn to navigate using only local, relative distances to obstacles and targets, even as the dimensionality of space grows?';

export const QUESTION_PLAIN =
  'Instead of a map of the whole world, a snake gets only what is near it, measured from its own point of view: how far to the food, the walls and its own tail. The game then grows extra dimensions — three, four and more — to see whether those few local cues still lead somewhere.';

export const TILES: StoryTile[] = [
  {
    title: 'Sophomore year, Machine Psychology Lab',
    body: 'Built in Professor Daniel Haehn’s lab: a web framework for spatial navigation in any number of dimensions.',
    span: [2, 1],
    art: 'lab',
  },
  {
    title: 'Maps blow up',
    body: 'Describing the whole environment grows exponentially as dimensions are added. Distances to nearby things stay compact.',
    stat: 'exponential vs. compact',
    span: [1, 1],
    art: 'grow',
  },
  {
    title: 'Navigate like people do',
    body: 'Humans seem to steer by local cues around them, not by a list of global positions. The snake does the same.',
    span: [1, 1],
    art: 'local',
  },
  {
    title: 'Same answer from any angle',
    body: 'Every measurement is taken in the snake’s own frame, so moving or rotating the whole world changes nothing it sees.',
    span: [1, 2],
    art: 'invariant',
  },
  {
    title: 'Turning in N dimensions',
    body: 'A turn is a rotation in one plane that contains the forward direction. Planes that would only spin it in place are left out.',
    stat: 'N − 1 planes',
    span: [1, 1],
    art: 'planes',
  },
  {
    title: 'A very small brain',
    body: 'Two layers with 24 hidden units read the distance cues and pick a turn.',
    stat: '3N−1 → 24 → N−1',
    span: [2, 1],
    art: 'net',
  },
  {
    title: 'Evolution, not backprop',
    body: 'Genetic algorithms breed the next generation from the fittest snakes. No backward pass is needed, which suits laptops and phones.',
    span: [1, 1],
    art: 'evolve',
  },
  {
    title: 'Trains in your browser',
    body: 'Whole populations train and render client-side in WebGL, no cloud server, up to 4.58× faster than the earlier cloud version.',
    stat: '4.58×',
    span: [1, 1],
    art: 'browser',
  },
  {
    title: 'One shared GPU context',
    body: 'Letting the trainer and the renderer share one WebGL context removed the GPU→CPU→GPU round trip.',
    stat: '31.97×',
    span: [2, 1],
    art: 'gpu',
  },
  {
    title: 'In 2D, it learns',
    body: 'On a flat board the snakes used these cues to avoid walls and obstacles and to reach the food.',
    stat: '2D ✓',
    span: [1, 1],
    art: 'yes',
  },
  {
    title: 'Beyond 2D, it stalls',
    body: 'Past two dimensions, learning failed to generalize. The hypothesis, as stated, was falsified.',
    stat: 'N > 2 ✗',
    span: [1, 1],
    art: 'no',
  },
  {
    title: 'Optimizer or senses?',
    body: 'Was it the genetic algorithm or the representation? MarI/O Kart kept the senses and changed the optimizer to find out.',
    span: [2, 1],
    art: 'fork',
    link: { href: '/projects/mario-kart/', label: 'Read the MarI/O Kart story →' },
  },
];

export const HYPOTHESIS =
  'By mimicking this kind of local perception, a small multi-layer perceptron should learn to navigate in higher dimensions, with the same few distance cues in every one.';

export const GA_STEPS = [
  ['Spawn', 'A population of snakes starts with random weights.'],
  ['Play', 'Every game runs in parallel until all the snakes are out.'],
  ['Select', 'Each snake is scored on how much closer it got to its food; fitter snakes are likelier parents.'],
  ['Breed', 'Children mix their parents’ weights value by value, then a few values are nudged at random.'],
] as const;

export const LOOP_STEPS = [
  ['Observe', 'Food, walls and body, measured in the snake’s own frame'],
  ['Decide', 'The network outputs a turn: an angle on a plane'],
  ['Move', 'Rotate the frame, step forward one unit'],
  ['Show', 'Draw the game straight from the GPU'],
] as const;

// Tables 2 and 3: time for one update of the game simulation, in milliseconds
export const BENCH = {
  snakes: [300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900],
  cloud: [430, 575, 722, 871, 1016, 1159, 1300, 1447, 1600, 1737, 1878, 2025, 2174, 2336, 2461, 2606, 2766],
  edge: [107, 137, 169, 203, 244, 278, 318, 335, 362, 402, 425, 474, 497, 510, 538, 583, 617],
  uwc: [75, 79, 81, 78, 79, 76, 77, 83, 86, 83, 87, 89, 86, 93, 93, 103, 87],
};

export const SETUP = [
  ['Machine', 'Asus Zephyrus G15 laptop'],
  ['Processor', 'AMD Ryzen 9 5900HS, 8 cores'],
  ['Graphics', 'NVIDIA RTX 3070, 8 GB'],
  ['Measured', 'Time for one update of every game'],
  ['Samples', '400: 20 batch sizes × 20 trials'],
  ['Baseline', 'The earlier PyTorch cloud server, same machine'],
] as const;

export const OPEN = [
  {
    figure: '2D',
    title: 'Learns to navigate',
    note: 'Agents used the local cues to avoid collisions and reach targets.',
  },
  {
    figure: 'N>2',
    title: 'Fails to generalize',
    note: 'Under genetic algorithms the cues hit a sharp ceiling as space grew.',
  },
  {
    figure: '?',
    title: 'Not yet run',
    note: 'Gradient-based training or a larger network would separate an optimizer limit from a representation limit.',
  },
];

export const NEXT =
  'Snake-ML showed that a handful of local distance cues can guide an agent, and that a whole population can train and render live in an ordinary browser. MarI/O Kart carries those same cues into a 3D world with a stronger optimizer, and it learns to race.';
