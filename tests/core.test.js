/* Run: node --test tests/   (no dependencies) */
const test = require('node:test');
const assert = require('node:assert');
const C = require('../core.js');

const champs = C.createSyntheticChampions();

test('synthetic pool: 60 codenames, 12 per role, balanced comfort means', () => {
  assert.equal(champs.length, 60);
  for (const role of C.ROLES) {
    const inRole = champs.filter(c => c.role === role);
    assert.equal(inRole.length, 12, role);
    for (const key of ['ourComfort', 'oppComfort']) {
      const mean = inRole.reduce((s, c) => s + c[key], 0) / inRole.length;
      assert.ok(Math.abs(mean - 65) <= 1, `${role} ${key} mean ${mean}`);
    }
  }
  assert.ok(champs.every(c => c.synthetic === true));
  assert.equal(new Set(champs.map(c => c.name)).size, 60);
});

test('draft order: 20 actions, 10 bans, 10 picks, 5 picks per side', () => {
  assert.equal(C.DRAFT_ORDER.length, 20);
  assert.equal(C.DRAFT_ORDER.filter(a => a.phase === 'ban').length, 10);
  for (const team of ['blue', 'red']) {
    assert.equal(C.DRAFT_ORDER.filter(a => a.phase === 'pick' && a.team === team).length, 5);
    assert.equal(C.DRAFT_ORDER.filter(a => a.phase === 'ban' && a.team === team).length, 5);
  }
});

test('Fearless locking: picks lock for the series, bans do not carry over', () => {
  const game1 = { picksUs: ['top-1'], picksOpp: ['mid-1'], bans: ['bot-1', 'bot-2'] };
  const locked = C.lockedIds([game1], []);
  assert.ok(locked['top-1'] && locked['mid-1'], 'both teams picks lock');
  assert.ok(!locked['bot-1'] && !locked['bot-2'], 'bans are released next game');

  // Within the current game, bans are unavailable; current picks also lock.
  const actions = [
    { phase: 'ban', team: 'blue', championId: 'bot-1' },
    { phase: 'pick', team: 'blue', championId: 'top-2' }
  ];
  const un = C.unavailableIds([game1], actions);
  assert.ok(un['bot-1'] && un['top-2'] && un['top-1']);
  assert.ok(!un['bot-2'], 'last game ban not repeated is available again');
});

test('pool depth counts locked champions per role', () => {
  const locked = { 'top-1': true, 'top-2': true, 'mid-1': true };
  const depth = C.poolDepth(champs, locked, 3);
  const top = depth.find(d => d.role === 'Top');
  assert.equal(top.available, 10);
  assert.equal(top.neededForFullSeries, 10); // Bo5: 5 games x 2 teams
  assert.equal(depth.find(d => d.role === 'Mid').available, 11);
});

test('recommendations: legal only, explained, future cost shrinks in last game', () => {
  const base = {
    champions: champs, unavailable: { 'top-1': true }, locked: {},
    phase: 'pick', actingSide: 'us', filledRoles: {},
    maxGames: 5, targetWins: 3, weights: C.DEFAULT_WEIGHTS, limit: 5
  };
  const early = C.recommend({ ...base, gameNumber: 1 });
  assert.equal(early.length, 5);
  assert.ok(early.every(r => r.champion.id !== 'top-1'));
  assert.ok(early.every(r => r.reasons.length >= 2));
  assert.ok(early[0].reasons.join(' ').includes('future value'));

  const last = C.recommend({ ...base, gameNumber: 5 });
  assert.ok(last[0].reasons.join(' ').includes('no future cost'));

  const ban = C.recommend({ ...base, phase: 'ban', gameNumber: 1 });
  assert.ok(ban[0].reasons.join(' ').includes('does not carry over'));

  const filled = C.recommend({ ...base, gameNumber: 1, filledRoles: { Top: true, Mid: true } });
  assert.ok(filled.every(r => r.champion.role !== 'Top' && r.champion.role !== 'Mid'));
});

test('game win probability is monotonic in comfort and bounded', () => {
  const mk = comfort => C.ROLES.map((role, i) => ({
    id: role + i, name: role, role, strength: 60,
    ourComfort: comfort, oppComfort: 60, early: 50, scaling: 50
  }));
  const strong = C.gameWinProb(mk(90), mk(60), true, C.DEFAULT_WEIGHTS);
  const even = C.gameWinProb(mk(60), mk(60), true, C.DEFAULT_WEIGHTS);
  const weak = C.gameWinProb(mk(30), mk(60), true, C.DEFAULT_WEIGHTS);
  assert.ok(strong > even && even > weak);
  assert.ok(weak > 0 && strong < 1);
});

test('Monte Carlo: 100k series, seeded reproducibility, sane distribution', () => {
  const opts = {
    champions: champs, iterations: 100000, seed: 42,
    targetWins: 3, usBlueNext: true, weights: C.DEFAULT_WEIGHTS
  };
  const t0 = Date.now();
  const a = C.simulateSeries(opts);
  const ms = Date.now() - t0;
  const b = C.simulateSeries({ ...opts, iterations: 20000 });
  const b2 = C.simulateSeries({ ...opts, iterations: 20000 });
  assert.equal(b.seriesWinProb, b2.seriesWinProb, 'same seed, same result');
  assert.equal(a.iterations, 100000);
  assert.ok(a.seriesWinProb > 0.35 && a.seriesWinProb < 0.65,
    `balanced pool should be near 50/50, got ${a.seriesWinProb}`);
  assert.ok(a.ci95[0] < a.seriesWinProb && a.seriesWinProb < a.ci95[1]);
  const totalProb = a.scorelines.reduce((s, x) => s + x.probability, 0);
  assert.ok(Math.abs(totalProb - 1) < 1e-9);
  assert.deepEqual(a.scorelines.map(s => s.scoreline).sort(),
    ['0-3', '1-3', '2-3', '3-0', '3-1', '3-2']);
  assert.ok(a.avgGames > 3 && a.avgGames < 5);
  assert.ok(a.keyForks.length >= 1 && a.keyForks.length <= 5);
  console.log(`  [info] 100,000 series simulated in ${ms} ms; win prob ${(a.seriesWinProb * 100).toFixed(1)}%`);
});

test('Monte Carlo respects current score and locked pool', () => {
  const lockedIds = champs.slice(0, 20).map(c => c.id); // games 1-2 picks
  const ahead = C.simulateSeries({
    champions: champs, lockedIds, scoreUs: 2, scoreOpp: 0,
    iterations: 20000, seed: 7, targetWins: 3, usBlueNext: true
  });
  assert.ok(ahead.seriesWinProb > 0.8, `2-0 up should be strong favourite, got ${ahead.seriesWinProb}`);
  assert.ok(ahead.scorelines.every(s => !s.scoreline.startsWith('0-')));
});

test('CSV round-trip preserves champions', () => {
  const csv = C.championsToCSV(champs);
  const back = C.championsFromCSV(csv, 3);
  assert.deepEqual(back.errors, []);
  assert.equal(back.champions.length, 60);
  assert.equal(back.champions[0].name, champs[0].name);
  assert.equal(back.champions[0].ourComfort, champs[0].ourComfort);
});

test('CSV import rejects bad files whole, with line errors', () => {
  const bad = [
    'name,role,strength,our_comfort,opp_comfort,early,scaling',
    'Alpha,Top,80,90,40,50,50',
    'Alpha,Mid,80,90,40,50,50',          // duplicate
    'Beta,Wizard,80,90,40,50,50',        // unknown role
    'Gamma,Bot,800,90,40,50,50'          // out of range
  ].join('\n');
  const res = C.championsFromCSV(bad, 3);
  assert.equal(res.champions, null);
  assert.equal(res.errors.length, 3);

  const missing = C.championsFromCSV('name,role\nAlpha,Top\n', 3);
  assert.equal(missing.champions, null);
  assert.ok(missing.errors.length >= 1);

  const quoted = C.championsFromCSV(
    'name,role,strength,our_comfort,opp_comfort,early,scaling\n"Alpha, Prime",Top,80,90,40,50,50\n', 3);
  assert.deepEqual(quoted.errors, []);
  assert.equal(quoted.champions[0].name, 'Alpha, Prime');
  assert.ok(quoted.warnings.length >= 1, 'thin pool warning');
});

test('series plan CSV has header and one row per game', () => {
  const csv = C.seriesPlanToCSV([{
    game: 1, ourSide: 'blue', winner: 'us',
    picksUs: ['Bulwark'], picksOpp: ['Anvil'], bans: ['Snare'], winProbUs: 0.55
  }]);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('game,our_side,winner'));
  assert.ok(lines[1].includes('Bulwark'));
});
