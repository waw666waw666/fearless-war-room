/* Fearless War Room — pure core logic.
   Shared by the browser app (window.FearlessCore) and Node tests (module.exports).
   No Riot assets, no real player/team data: every bundled champion is a
   synthetic codename with invented numbers. See METHODOLOGY.md. */
(function (global) {
  'use strict';

  var ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'];

  /* Standard 20-action draft order (6 bans, 6 picks, 4 bans, 4 picks).
     team is the draft side ('blue' | 'red'), not "us"/"them". */
  var DRAFT_ORDER = [
    { phase: 'ban', team: 'blue' }, { phase: 'ban', team: 'red' },
    { phase: 'ban', team: 'blue' }, { phase: 'ban', team: 'red' },
    { phase: 'ban', team: 'blue' }, { phase: 'ban', team: 'red' },
    { phase: 'pick', team: 'blue' },
    { phase: 'pick', team: 'red' }, { phase: 'pick', team: 'red' },
    { phase: 'pick', team: 'blue' }, { phase: 'pick', team: 'blue' },
    { phase: 'pick', team: 'red' },
    { phase: 'ban', team: 'red' }, { phase: 'ban', team: 'blue' },
    { phase: 'ban', team: 'red' }, { phase: 'ban', team: 'blue' },
    { phase: 'pick', team: 'red' },
    { phase: 'pick', team: 'blue' }, { phase: 'pick', team: 'blue' },
    { phase: 'pick', team: 'red' }
  ];

  /* Seeded PRNG (mulberry32) so a coach can reproduce a simulation exactly. */
  function mulberry32(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function logistic(x) { return 1 / (1 + Math.exp(-x)); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  var EPITHETS = {
    Top: ['Bulwark', 'Anvil', 'Summit', 'Granite', 'Rampart', 'Quarry', 'Monolith', 'Terrace', 'Bastion', 'Cinderwall', 'Highkeep', 'Stonefall'],
    Jungle: ['Thicket', 'Riverbend', 'Snare', 'Undertow', 'Bramble', 'Ford', 'Canopy', 'Mire', 'Trailhead', 'Hollow', 'Current', 'Rootway'],
    Mid: ['Meridian', 'Crosswind', 'Axis', 'Lantern', 'Pivot', 'Signal', 'Compass', 'Zenith', 'Vector', 'Echohall', 'Midpoint', 'Northgate'],
    Bot: ['Longshot', 'Volley', 'Marksman', 'Crossbow', 'Artillery', 'Salvo', 'Trajectory', 'Piercer', 'Ballista', 'Ricochet', 'Sharpsight', 'Downrange'],
    Support: ['Aegis', 'Wardlight', 'Shelter', 'Lifeline', 'Harbor', 'Beacon', 'Guardian', 'Tether', 'Sanctum', 'Watchpost', 'Mender', 'Anchorite']
  };

  /* Deterministic synthetic pool: 12 codenames per role = 60 champions.
     A Bo5 needs 10 distinct picks per role (one per team per game), so 12
     leaves exactly 2 spare per role by game 5 — the budget pressure is real. */
  function createSyntheticChampions() {
    var rng = mulberry32(20261211);
    var champs = [];
    ROLES.forEach(function (role) {
      EPITHETS[role].forEach(function (name, i) {
        champs.push({
          id: role.toLowerCase() + '-' + (i + 1),
          name: name,
          role: role,
          strength: Math.round(42 + rng() * 50),
          ourComfort: Math.round(35 + rng() * 60),
          oppComfort: Math.round(35 + rng() * 60),
          early: Math.round(30 + rng() * 65),
          scaling: Math.round(30 + rng() * 65),
          synthetic: true
        });
      });
    });
    /* Balance the synthetic pool: shift each role's comfort means to 65 for
       both teams, so the demo starts near 50/50 instead of baking in a
       favourite. Contested champions (high comfort both sides) remain. */
    ROLES.forEach(function (role) {
      ['ourComfort', 'oppComfort'].forEach(function (key) {
        var inRole = champs.filter(function (c) { return c.role === role; });
        var mean = inRole.reduce(function (s, c) { return s + c[key]; }, 0) / inRole.length;
        inRole.forEach(function (c) { c[key] = Math.round(clamp(c[key] + (65 - mean), 5, 98)); });
      });
    });
    return champs;
  }

  var DEFAULT_WEIGHTS = { comfort: 0.55, strength: 0.45, futureCost: 0.35, sideAdvantage: 0.06 };

  function pickScore(champ, side, w) {
    var comfort = side === 'us' ? champ.ourComfort : champ.oppComfort;
    return w.comfort * comfort + w.strength * champ.strength +
      0.08 * champ.early + 0.08 * champ.scaling;
  }

  /* Fearless locking rule, in one place:
     - every champion PICKED in any earlier game (by either team) is locked
       for the rest of the series;
     - BANS never carry between games;
     - within the current game, picks and bans are both unavailable. */
  function lockedIds(completedGames, currentActions) {
    var locked = {};
    (completedGames || []).forEach(function (g) {
      (g.picksUs || []).concat(g.picksOpp || []).forEach(function (id) { locked[id] = true; });
    });
    (currentActions || []).forEach(function (a) {
      if (a.phase === 'pick') locked[a.championId] = true;
    });
    return locked;
  }

  function unavailableIds(completedGames, currentActions) {
    var un = lockedIds(completedGames, currentActions);
    (currentActions || []).forEach(function (a) { un[a.championId] = true; });
    return un;
  }

  function poolDepth(champions, locked, targetWins) {
    return ROLES.map(function (role) {
      var inRole = champions.filter(function (c) { return c.role === role; });
      var avail = inRole.filter(function (c) { return !locked[c.id]; });
      function avg(list, key) {
        return list.length ? list.reduce(function (s, c) { return s + c[key]; }, 0) / list.length : 0;
      }
      /* Picks still needed from this role if the series goes the distance:
         2 per remaining game is the worst case; we report spare depth. */
      return {
        role: role, total: inRole.length, available: avail.length,
        lockedCount: inRole.length - avail.length,
        avgOurComfort: avg(avail, 'ourComfort'),
        avgOppComfort: avg(avail, 'oppComfort'),
        bestOur: avail.slice().sort(function (a, b) { return b.ourComfort - a.ourComfort; })[0] || null,
        bestOpp: avail.slice().sort(function (a, b) { return b.oppComfort - a.oppComfort; })[0] || null,
        neededForFullSeries: (targetWins * 2 - 1) * 2 /* max games x 1 pick per team per game */
      };
    });
  }

  /* Explainable recommendations for the current turn.
     actingSide: 'us' | 'opp' (whose turn it is, from our point of view).
     For our pick we score value now minus future cost (spending a scarce
     high-comfort champion early). For our ban we score denial value.
     For opponent turns we show what they are likely to take / what hurts us,
     so the coach sees the threat either way. */
  function recommend(opts) {
    var champions = opts.champions, un = opts.unavailable, locked = opts.locked;
    var w = opts.weights || DEFAULT_WEIGHTS;
    var gamesLeftAfterThis = Math.max(0, opts.maxGames - opts.gameNumber);
    var filledRoles = opts.filledRoles || {};
    var depth = {};
    poolDepth(champions, locked, opts.targetWins).forEach(function (d) { depth[d.role] = d; });

    var scored = champions.filter(function (c) { return !un[c.id]; }).map(function (c) {
      var d = depth[c.role];
      var reasons = [];
      var score;
      if (opts.phase === 'pick') {
        var side = opts.actingSide;
        var base = pickScore(c, side, w);
        /* Future cost: how much worse is the next option in this role, and
           how many games remain to feel that loss? */
        var peers = champions.filter(function (p) {
          return p.role === c.role && p.id !== c.id && !locked[p.id];
        }).sort(function (a, b) { return pickScore(b, side, w) - pickScore(a, side, w); });
        var replacement = peers.length ? pickScore(peers[0], side, w) : 0;
        var scarcity = clamp((base - replacement) / 25, 0, 1.5);
        var futureCost = w.futureCost * scarcity * gamesLeftAfterThis * 6;
        score = base - futureCost;
        reasons.push((side === 'us' ? 'Our' : 'Their') + ' comfort ' +
          (side === 'us' ? c.ourComfort : c.oppComfort) + ', strength ' + c.strength);
        if (gamesLeftAfterThis > 0) {
          reasons.push('Spending it now costs ~' + futureCost.toFixed(1) +
            ' future value (' + d.available + ' left in ' + c.role + ', ' +
            gamesLeftAfterThis + ' game(s) after this)');
        } else {
          reasons.push('Last possible game — no future cost, spend freely');
        }
        if (d.available <= 4) reasons.push('⚠ ' + c.role + ' pool is thin (' + d.available + ' available)');
      } else { /* ban */
        var threatSide = opts.actingSide === 'us' ? 'opp' : 'us';
        var threat = pickScore(c, threatSide, w);
        /* Banning does not lock: the champion returns next game, so a ban is
           worth less the more games remain — say so explicitly. */
        score = threat * (gamesLeftAfterThis > 0 ? 0.85 : 1);
        reasons.push('Denies ' + (threatSide === 'opp' ? 'their' : 'our') + ' comfort ' +
          (threatSide === 'opp' ? c.oppComfort : c.ourComfort) + ' / strength ' + c.strength + ' this game');
        reasons.push(gamesLeftAfterThis > 0
          ? 'Ban does not carry over — it returns next game, so this only buys one game'
          : 'Final game — ban denial is permanent for the series');
      }
      return { champion: c, score: score, reasons: reasons };
    });

    if (opts.phase === 'pick') {
      scored = scored.filter(function (s) { return !filledRoles[s.champion.role]; });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, opts.limit || 5);
  }

  function gameWinProb(picksUs, picksOpp, usIsBlue, w) {
    w = w || DEFAULT_WEIGHTS;
    function avg(list, side) {
      return list.length ? list.reduce(function (s, c) { return s + pickScore(c, side, w); }, 0) / list.length : 50;
    }
    var diff = avg(picksUs, 'us') - avg(picksOpp, 'opp');
    var side = usIsBlue ? w.sideAdvantage : -w.sideAdvantage;
    return logistic(diff / 9 + side);
  }

  /* Monte Carlo over the remaining series.
     Each simulated game: each team bans 3 highest-threat available champions,
     then picks one per role, sampling among its top-4 available by score
     (weighted). Picks lock for later simulated games (Fearless); bans reset.
     Returns series win probability with a normal-approx 95% CI, scoreline
     distribution, average games, and "key forks": champions whose presence
     in our picks most separates series wins from losses. */
  function simulateSeries(opts) {
    var champions = opts.champions;
    var w = opts.weights || DEFAULT_WEIGHTS;
    var iterations = Math.max(1, Math.floor(opts.iterations || 100000));
    var target = opts.targetWins || 3;
    var rng = mulberry32(opts.seed == null ? 42 : opts.seed);
    var n = champions.length;
    var indexById = {};
    champions.forEach(function (c, i) { indexById[c.id] = i; });

    var usScore = champions.map(function (c) { return pickScore(c, 'us', w); });
    var oppScore = champions.map(function (c) { return pickScore(c, 'opp', w); });
    var byRoleUs = {}, byRoleOpp = {};
    ROLES.forEach(function (role) {
      var idx = champions.map(function (c, i) { return i; })
        .filter(function (i) { return champions[i].role === role; });
      byRoleUs[role] = idx.slice().sort(function (a, b) { return usScore[b] - usScore[a]; });
      byRoleOpp[role] = idx.slice().sort(function (a, b) { return oppScore[b] - oppScore[a]; });
    });
    var allByUs = champions.map(function (c, i) { return i; })
      .sort(function (a, b) { return usScore[b] - usScore[a]; });
    var allByOpp = champions.map(function (c, i) { return i; })
      .sort(function (a, b) { return oppScore[b] - oppScore[a]; });

    var baseLocked = new Uint8Array(n);
    (opts.lockedIds || []).forEach(function (id) {
      if (indexById[id] != null) baseLocked[indexById[id]] = 1;
    });

    var startUs = opts.scoreUs || 0, startOpp = opts.scoreOpp || 0;
    var scorelines = {}, seriesWins = 0, totalGames = 0;
    var pickInWin = new Float64Array(n), pickInLoss = new Float64Array(n);
    var simPicks = new Int16Array(64);

    function samplePick(sortedIdx, blocked) {
      var top = [], weights = [], sum = 0;
      for (var k = 0; k < sortedIdx.length && top.length < 4; k++) {
        var i = sortedIdx[k];
        if (!blocked[i]) {
          top.push(i);
          var wt = Math.exp(-top.length * 0.55);
          weights.push(wt); sum += wt;
        }
      }
      if (!top.length) return -1;
      var r = rng() * sum;
      for (var j = 0; j < top.length; j++) { r -= weights[j]; if (r <= 0) return top[j]; }
      return top[top.length - 1];
    }

    for (var sim = 0; sim < iterations; sim++) {
      var locked = new Uint8Array(baseLocked);
      var winsUs = startUs, winsOpp = startOpp, games = 0, pickCount = 0;
      var usBlue = !!opts.usBlueNext;
      var firstGameProb = opts.currentGameWinProb; /* may be null/undefined */

      while (winsUs < target && winsOpp < target) {
        games++;
        var pUs;
        if (firstGameProb != null && games === 1) {
          pUs = firstGameProb; /* current draft already decided on paper */
        } else {
          var blocked = new Uint8Array(locked);
          var b, bi;
          /* Bans: 3 per team, highest opponent threat; reset next game. */
          var banned = 0;
          for (b = 0; b < allByOpp.length && banned < 3; b++) {
            bi = allByOpp[b]; if (!blocked[bi]) { blocked[bi] = 1; banned++; }
          }
          banned = 0;
          for (b = 0; b < allByUs.length && banned < 3; b++) {
            bi = allByUs[b]; if (!blocked[bi]) { blocked[bi] = 1; banned++; }
          }
          var sumUs = 0, sumOpp = 0, cntUs = 0, cntOpp = 0;
          for (var rIdx = 0; rIdx < ROLES.length; rIdx++) {
            var role = ROLES[rIdx];
            /* Alternate who picks first per role by side, so neither team
               gets a structural first-pick edge in every role. */
            var usFirst = ((rIdx + (usBlue ? 0 : 1)) % 2) === 0;
            for (var turn = 0; turn < 2; turn++) {
              if ((turn === 0) === usFirst) {
                var pu = samplePick(byRoleUs[role], blocked);
                if (pu >= 0) { blocked[pu] = 1; locked[pu] = 1; sumUs += usScore[pu]; cntUs++; simPicks[pickCount++] = pu; }
              } else {
                var po = samplePick(byRoleOpp[role], blocked);
                if (po >= 0) { blocked[po] = 1; locked[po] = 1; sumOpp += oppScore[po]; cntOpp++; }
              }
            }
          }
          var diff = (cntUs ? sumUs / cntUs : 50) - (cntOpp ? sumOpp / cntOpp : 50);
          pUs = logistic(diff / 9 + (usBlue ? w.sideAdvantage : -w.sideAdvantage));
        }
        if (rng() < pUs) winsUs++; else winsOpp++;
        usBlue = !usBlue;
      }
      totalGames += games;
      var key = winsUs + '-' + winsOpp;
      scorelines[key] = (scorelines[key] || 0) + 1;
      var won = winsUs >= target;
      if (won) seriesWins++;
      for (var p = 0; p < pickCount; p++) {
        if (won) pickInWin[simPicks[p]]++; else pickInLoss[simPicks[p]]++;
      }
    }

    var p = seriesWins / iterations;
    var se = Math.sqrt(Math.max(p * (1 - p), 0) / iterations);
    var forks = champions.map(function (c, i) {
      var inWin = seriesWins ? pickInWin[i] / seriesWins : 0;
      var inLoss = (iterations - seriesWins) ? pickInLoss[i] / (iterations - seriesWins) : 0;
      return { champion: c, inWinRate: inWin, inLossRate: inLoss, delta: inWin - inLoss };
    }).filter(function (f) { return f.inWinRate + f.inLossRate > 0.02; })
      .sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); })
      .slice(0, 5);

    var lines = Object.keys(scorelines).sort().map(function (k) {
      return { scoreline: k, count: scorelines[k], probability: scorelines[k] / iterations };
    });

    return {
      iterations: iterations, seed: opts.seed == null ? 42 : opts.seed,
      seriesWinProb: p,
      ci95: [clamp(p - 1.96 * se, 0, 1), clamp(p + 1.96 * se, 0, 1)],
      scorelines: lines, avgGames: totalGames / iterations, keyForks: forks
    };
  }

  /* --- CSV --- */
  function parseCSV(text) {
    var rows = [], row = [], field = '', inQuotes = false;
    text = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
        } else field += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else field += ch;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ''; }); });
  }

  function csvEscape(v) {
    v = String(v == null ? '' : v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  var CSV_HEADER = ['name', 'role', 'strength', 'our_comfort', 'opp_comfort', 'early', 'scaling'];

  function championsToCSV(champions) {
    var lines = [CSV_HEADER.join(',')];
    champions.forEach(function (c) {
      lines.push([c.name, c.role, c.strength, c.ourComfort, c.oppComfort, c.early, c.scaling]
        .map(csvEscape).join(','));
    });
    return lines.join('\n') + '\n';
  }

  /* Returns {champions, errors, warnings}. On any error, champions is null
     so the caller keeps the old pool instead of half-importing. */
  function championsFromCSV(text, targetWins) {
    var rows = parseCSV(text);
    var errors = [], warnings = [];
    if (!rows.length) return { champions: null, errors: ['CSV is empty.'], warnings: warnings };
    var header = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    var col = {};
    CSV_HEADER.forEach(function (h) {
      col[h] = header.indexOf(h);
      if (col[h] < 0) errors.push('Missing column: ' + h);
    });
    if (errors.length) return { champions: null, errors: errors, warnings: warnings };

    var seen = {}, champs = [];
    for (var r = 1; r < rows.length; r++) {
      var cells = rows[r], line = r + 1;
      var name = (cells[col.name] || '').trim();
      var roleRaw = (cells[col.role] || '').trim();
      var role = ROLES.filter(function (x) { return x.toLowerCase() === roleRaw.toLowerCase(); })[0];
      if (!name) { errors.push('Line ' + line + ': empty name.'); continue; }
      if (seen[name.toLowerCase()]) { errors.push('Line ' + line + ': duplicate name "' + name + '".'); continue; }
      if (!role) { errors.push('Line ' + line + ': unknown role "' + roleRaw + '" (use ' + ROLES.join('/') + ').'); continue; }
      var nums = {}, bad = false;
      [['strength', 'strength'], ['our_comfort', 'ourComfort'], ['opp_comfort', 'oppComfort'],
       ['early', 'early'], ['scaling', 'scaling']].forEach(function (pair) {
        var v = Number((cells[col[pair[0]]] || '').trim());
        if (!isFinite(v) || v < 0 || v > 100) {
          errors.push('Line ' + line + ': ' + pair[0] + ' must be a number 0–100.');
          bad = true;
        } else nums[pair[1]] = v;
      });
      if (bad) continue;
      seen[name.toLowerCase()] = true;
      champs.push({
        id: 'imported-' + champs.length + '-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name: name, role: role, strength: nums.strength,
        ourComfort: nums.ourComfort, oppComfort: nums.oppComfort,
        early: nums.early, scaling: nums.scaling, synthetic: false
      });
    }
    if (errors.length) return { champions: null, errors: errors, warnings: warnings };
    if (!champs.length) return { champions: null, errors: ['No data rows found.'], warnings: warnings };

    var need = ((targetWins || 3) * 2 - 1) * 2; /* distinct picks per role: max games x both teams */
    ROLES.forEach(function (role) {
      var count = champs.filter(function (c) { return c.role === role; }).length;
      if (count < need * 1) {
        warnings.push(role + ' has ' + count + ' champion(s); a full-length series needs at least ' +
          need + ' distinct picks per role across both teams, so late games may run dry.');
      }
    });
    return { champions: champs, errors: [], warnings: warnings };
  }

  function seriesPlanToCSV(plan) {
    var lines = [['game', 'our_side', 'winner', 'our_picks', 'opp_picks', 'bans', 'model_win_prob_us'].join(',')];
    plan.forEach(function (g) {
      lines.push([g.game, g.ourSide, g.winner || '', (g.picksUs || []).join('; '),
        (g.picksOpp || []).join('; '), (g.bans || []).join('; '),
        g.winProbUs == null ? '' : g.winProbUs.toFixed(3)].map(csvEscape).join(','));
    });
    return lines.join('\n') + '\n';
  }

  var api = {
    ROLES: ROLES, DRAFT_ORDER: DRAFT_ORDER, DEFAULT_WEIGHTS: DEFAULT_WEIGHTS,
    mulberry32: mulberry32, logistic: logistic,
    createSyntheticChampions: createSyntheticChampions,
    pickScore: pickScore, lockedIds: lockedIds, unavailableIds: unavailableIds,
    poolDepth: poolDepth, recommend: recommend, gameWinProb: gameWinProb,
    simulateSeries: simulateSeries, parseCSV: parseCSV,
    championsToCSV: championsToCSV, championsFromCSV: championsFromCSV,
    seriesPlanToCSV: seriesPlanToCSV, CSV_HEADER: CSV_HEADER
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.FearlessCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
