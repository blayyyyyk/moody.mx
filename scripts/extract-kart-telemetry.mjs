// Builds src/site/content/mariokart-telemetry.json from two MarI/O Kart full-race telemetry files: the V36
// PPO run (87.498 s) and the imitation policy that replays the speedrunner's line (74.872 s). For each
// point of race progress it records when each run got there, so the page can show where seconds leak.
// Run manually: node scripts/extract-kart-telemetry.mjs [runsDir]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const runs = resolve(process.argv[2] ?? `${homedir()}/Desktop/MarIOKart-Best-Runs`);
const files = {
  agent: `${runs}/V36-87.498s/MarIOKart-V36-Figure8-full-race.telemetry.csv`,
  human: `${runs}/Native-History-74.872s/MarIOKart-Native-History-full-race.telemetry.csv`,
};
if (!existsSync(files.agent) || !existsSync(files.human)) {
  console.log('extract-kart-telemetry: run files not found, keeping the existing JSON');
  process.exit(0);
}

const FPS = 60;
function load(file) {
  const [header, ...rows] = readFileSync(file, 'utf8').trim().split('\n');
  const cols = header.split(',');
  const at = (name) => cols.indexOf(name);
  const frame = at('frame'), progress = at('race_progress'), speed = at('speed_frac'), lap = at('lap');
  let best = -Infinity;
  return rows.map((line) => {
    const v = line.split(',');
    best = Math.max(best, Number(v[progress]));
    return { t: Number(v[frame]) / FPS, p: best, speed: Number(v[speed]), lap: Number(v[lap]) };
  });
}
// first time a run reaches progress p, linearly interpolated between frames
function timeAt(series, p) {
  for (let i = 1; i < series.length; i++) {
    const a = series[i - 1], b = series[i];
    if (b.p >= p) return b.p === a.p ? b.t : a.t + ((p - a.p) / (b.p - a.p)) * (b.t - a.t);
  }
  return series.at(-1).t;
}
const agent = load(files.agent), human = load(files.human);
const N = 240;
const points = Array.from({ length: N + 1 }, (_, k) => {
  const p = k / N;
  const ta = timeAt(agent, p), th = timeAt(human, p);
  return [Number(p.toFixed(4)), Number((ta - th).toFixed(3))];
});
const lapStarts = (series) => series.filter((row, i) => i > 0 && row.lap !== series[i - 1].lap).map((row) => Number(row.p.toFixed(4)));
const out = {
  source: 'MarI/O Kart full-race telemetry, Figure-8 Circuit, 3 laps',
  agent: { label: 'PPO agent (V36)', seconds: 87.498 },
  human: { label: 'speedrunner line, replayed by the imitation policy', seconds: 74.872 },
  laps: lapStarts(human),
  gap: points,
};
writeFileSync(resolve(root, 'src/site/content/mariokart-telemetry.json'), `${JSON.stringify(out)}\n`);
console.log(`extract-kart-telemetry: ${points.length} points, final gap ${points.at(-1)[1]} s, laps at ${out.laps}`);
