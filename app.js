/* Fearless War Room — browser UI. All rules/model live in core.js. */
(function () {
  'use strict';
  var C = window.FearlessCore;
  var $ = function (id) { return document.getElementById(id); };

  var state = {
    champions: C.createSyntheticChampions(),
    usingSynthetic: true,
    targetWins: 3,
    firstSideUs: 'blue',
    completed: [],       /* {picksUs,picksOpp,bans,winner,ourSide,winProbUs} ids */
    actions: [],         /* current game: {phase,team,championId} */
    lastSim: null
  };

  function weights() {
    return {
      comfort: Number($('w-comfort').value) / 100,
      strength: Number($('w-strength').value) / 100,
      futureCost: Number($('w-future').value) / 100,
      sideAdvantage: Number($('w-side').value) / 100
    };
  }
  function maxGames() { return state.targetWins * 2 - 1; }
  function gameNumber() { return state.completed.length + 1; }
  function scoreUs() { return state.completed.filter(function (g) { return g.winner === 'us'; }).length; }
  function scoreOpp() { return state.completed.filter(function (g) { return g.winner === 'opp'; }).length; }
  function seriesOver() { return scoreUs() >= state.targetWins || scoreOpp() >= state.targetWins; }
  function ourSideThisGame() {
    var flip = (gameNumber() - 1) % 2 === 1;
    if (!flip) return state.firstSideUs;
    return state.firstSideUs === 'blue' ? 'red' : 'blue';
  }
  function champById(id) {
    return state.champions.filter(function (c) { return c.id === id; })[0];
  }
  function currentTurn() {
    if (seriesOver() || state.actions.length >= C.DRAFT_ORDER.length) return null;
    return C.DRAFT_ORDER[state.actions.length];
  }
  function actingSide(turn) {
    return turn.team === ourSideThisGame() ? 'us' : 'opp';
  }
  function filledRolesFor(side) {
    var filled = {};
    state.actions.forEach(function (a) {
      if (a.phase === 'pick' && actingSide(a) === side) {
        var c = champById(a.championId);
        if (c) filled[c.role] = true;
      }
    });
    return filled;
  }
  function draftComplete() { return state.actions.length >= C.DRAFT_ORDER.length; }
  function currentPicks(side) {
    return state.actions.filter(function (a) {
      return a.phase === 'pick' && actingSide(a) === side;
    }).map(function (a) { return champById(a.championId); }).filter(Boolean);
  }
  function currentWinProb() {
    if (!draftComplete()) return null;
    return C.gameWinProb(currentPicks('us'), currentPicks('opp'),
      ourSideThisGame() === 'blue', weights());
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function render() {
    $('score-us').textContent = scoreUs();
    $('score-opp').textContent = scoreOpp();
    var turn = currentTurn();
    $('draft-title').textContent = seriesOver()
      ? 'Series complete'
      : 'Game ' + gameNumber() + ' draft — we are ' + ourSideThisGame();
    $('blue-who').textContent = ourSideThisGame() === 'blue' ? '(us)' : '(opponent)';
    $('red-who').textContent = ourSideThisGame() === 'red' ? '(us)' : '(opponent)';
    $('series-status').textContent = seriesOver()
      ? (scoreUs() > scoreOpp() ? '🏆 Series won ' + scoreUs() + '–' + scoreOpp()
                                : 'Series lost ' + scoreUs() + '–' + scoreOpp())
      : 'First to ' + state.targetWins + ' · game ' + gameNumber() + ' of up to ' + maxGames();

    if (seriesOver()) {
      $('turn-indicator').textContent = 'Reset the series or export the plan below.';
    } else if (!turn) {
      $('turn-indicator').textContent = 'Draft complete — record the result to lock these picks and start the next game.';
    } else {
      $('turn-indicator').textContent =
        (actingSide(turn) === 'us' ? 'Our' : "Opponent's") + ' ' + turn.phase +
        ' (' + turn.team + ') — click a champion in the pool.';
    }

    ['blue', 'red'].forEach(function (side) {
      var ol = $(side + '-actions');
      ol.innerHTML = '';
      var slot = 0;
      C.DRAFT_ORDER.forEach(function (step, idx) {
        if (step.team !== side) return;
        slot++;
        var li = document.createElement('li');
        li.className = step.phase;
        var action = state.actions[idx];
        if (action) {
          var c = champById(action.championId);
          li.classList.add('filled');
          li.innerHTML = '<span class="kind">' + step.phase + '</span><span class="champ">' +
            esc(c ? c.name + ' · ' + c.role : action.championId) + '</span>';
        } else {
          li.innerHTML = '<span class="kind">' + step.phase + ' ' + slot + '</span><span class="muted">—</span>';
          if (turn && idx === state.actions.length) li.classList.add('current');
        }
        ol.appendChild(li);
      });
    });

    var wp = currentWinProb();
    $('game-result').hidden = !(draftComplete() && !seriesOver());
    if (wp != null) {
      $('game-winprob').innerHTML = 'Model win probability for this draft: <strong>' +
        (wp * 100).toFixed(1) + '%</strong> for us. A range, not a prophecy — see methodology.';
    }

    var hist = $('history');
    if (!state.completed.length) {
      hist.innerHTML = '<li class="muted">No games recorded yet. Picks from finished games lock for the whole series; bans come back.</li>';
    } else {
      hist.innerHTML = state.completed.map(function (g, i) {
        function names(ids) {
          return ids.map(function (id) { var c = champById(id); return c ? esc(c.name) : esc(id); }).join(', ');
        }
        return '<li>Game ' + (i + 1) + ' (we were ' + g.ourSide + '): <strong>' +
          (g.winner === 'us' ? 'won' : 'lost') + '</strong> · our picks: ' + names(g.picksUs) +
          ' · opp picks: ' + names(g.picksOpp) + ' · bans (now released): ' + names(g.bans) + '</li>';
      }).join('');
    }

    renderPool();
    renderRecommendations();
    renderDepth();
    ['w-comfort', 'w-strength', 'w-future', 'w-side'].forEach(function (id) {
      $(id + '-v').textContent = $(id).value;
    });
    $('undo').disabled = !state.actions.length;
    $('auto-draft').disabled = !turn;
  }

  function championState(c) {
    var locked = C.lockedIds(state.completed, state.actions);
    var un = C.unavailableIds(state.completed, state.actions);
    if (locked[c.id]) {
      var inCurrent = state.actions.some(function (a) { return a.phase === 'pick' && a.championId === c.id; });
      return { kind: 'locked', label: inCurrent ? '🔒 picked this game' : '🔒 Fearless-locked' };
    }
    if (un[c.id]) return { kind: 'banned', label: '🚫 banned this game' };
    var turn = currentTurn();
    if (turn && turn.phase === 'pick' && filledRolesFor(actingSide(turn))[c.role]) {
      return { kind: 'rolefilled', label: c.role + ' already filled' };
    }
    return { kind: 'available', label: 'available' };
  }

  function renderPool() {
    var q = $('pool-search').value.trim().toLowerCase();
    var role = $('pool-role').value;
    var availOnly = $('pool-available-only').checked;
    var turn = currentTurn();
    var pool = $('pool');
    pool.innerHTML = '';
    state.champions
      .filter(function (c) { return (!role || c.role === role) && (!q || c.name.toLowerCase().indexOf(q) >= 0); })
      .forEach(function (c) {
        var st = championState(c);
        if (availOnly && st.kind !== 'available') return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'champ-btn ' + st.kind;
        btn.disabled = !turn || st.kind !== 'available';
        btn.innerHTML = '<span class="name">' + esc(c.name) + '</span>' +
          '<span class="meta">' + c.role + ' · str ' + c.strength +
          ' · our comfort ' + c.ourComfort + ' · opp ' + c.oppComfort + '</span>' +
          '<span class="state">' + st.label + '</span>';
        btn.addEventListener('click', function () { takeAction(c.id); });
        pool.appendChild(btn);
      });
    if (!pool.children.length) pool.innerHTML = '<p class="muted">No champions match the filter.</p>';
    $('pool-source').textContent = state.usingSynthetic
      ? '(synthetic codenames)' : '(your imported CSV)';
  }

  function renderRecommendations() {
    var ol = $('recommendations');
    var turn = currentTurn();
    if (!turn) {
      ol.innerHTML = '<li class="muted">' + (seriesOver()
        ? 'Series over.' : 'Draft complete — run the Monte Carlo below to see the series picture.') + '</li>';
      return;
    }
    var side = actingSide(turn);
    var recs = C.recommend({
      champions: state.champions,
      unavailable: C.unavailableIds(state.completed, state.actions),
      locked: C.lockedIds(state.completed, state.actions),
      phase: turn.phase, actingSide: side,
      filledRoles: filledRolesFor(side),
      gameNumber: gameNumber(), maxGames: maxGames(),
      targetWins: state.targetWins, weights: weights(), limit: 5
    });
    ol.innerHTML = recs.map(function (r) {
      return '<li><span class="rec-head">' + esc(r.champion.name) + '</span> ' +
        '<span class="muted">' + r.champion.role + '</span> ' +
        '<span class="rec-score">score ' + r.score.toFixed(1) + '</span>' +
        '<ul>' + r.reasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></li>';
    }).join('') || '<li class="muted">No legal champions left for this turn.</li>';
  }

  function renderDepth() {
    var locked = C.lockedIds(state.completed, state.actions);
    var depth = C.poolDepth(state.champions, locked, state.targetWins);
    $('depth').innerHTML = depth.map(function (d) {
      var pct = d.total ? Math.round(d.available / d.total * 100) : 0;
      var cls = d.available <= 2 ? 'critical' : (d.available <= 4 ? 'thin' : '');
      var warn = d.available <= 4 ? ' ⚠ thin' : '';
      return '<div class="depth-row"><span>' + d.role + '</span>' +
        '<div class="depth-bar"><div class="depth-fill ' + cls + '" style="width:' + pct + '%"></div></div>' +
        '<span class="small">' + d.available + '/' + d.total + ' left' + warn +
        '<br><span class="muted">avg comfort us ' + d.avgOurComfort.toFixed(0) +
        ' · opp ' + d.avgOppComfort.toFixed(0) + '</span></span></div>';
    }).join('');
  }

  function takeAction(championId) {
    var turn = currentTurn();
    if (!turn) return;
    var c = champById(championId);
    if (!c || championState(c).kind !== 'available') return;
    state.actions.push({ phase: turn.phase, team: turn.team, championId: championId });
    render();
  }

  function recordGame(winner) {
    if (!draftComplete() || seriesOver()) return;
    state.completed.push({
      picksUs: currentPicks('us').map(function (c) { return c.id; }),
      picksOpp: currentPicks('opp').map(function (c) { return c.id; }),
      bans: state.actions.filter(function (a) { return a.phase === 'ban'; })
        .map(function (a) { return a.championId; }),
      winner: winner,
      ourSide: ourSideThisGame(),
      winProbUs: currentWinProb()
    });
    state.actions = [];
    render();
  }

  function resetSeries() {
    state.completed = [];
    state.actions = [];
    state.lastSim = null;
    $('sim-results').innerHTML = '<p class="muted">Not run yet. Default is 100,000 simulated series.</p>';
    $('sim-timing').textContent = '';
    render();
  }

  function download(filename, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function planRows() {
    var rows = state.completed.map(function (g, i) {
      function names(ids) {
        return ids.map(function (id) { var c = champById(id); return c ? c.name : id; });
      }
      return {
        game: i + 1, ourSide: g.ourSide, winner: g.winner,
        picksUs: names(g.picksUs), picksOpp: names(g.picksOpp),
        bans: names(g.bans), winProbUs: g.winProbUs
      };
    });
    if (state.actions.length) {
      rows.push({
        game: gameNumber(), ourSide: ourSideThisGame(), winner: 'in progress',
        picksUs: currentPicks('us').map(function (c) { return c.name; }),
        picksOpp: currentPicks('opp').map(function (c) { return c.name; }),
        bans: state.actions.filter(function (a) { return a.phase === 'ban'; })
          .map(function (a) { var c = champById(a.championId); return c ? c.name : a.championId; }),
        winProbUs: currentWinProb()
      });
    }
    return rows;
  }

  function runSimulation() {
    var iterations = Math.max(1000, Math.min(500000, Number($('sim-iterations').value) || 100000));
    $('sim-iterations').value = iterations;
    var seed = Number($('sim-seed').value) || 42;
    if (seriesOver()) {
      $('sim-results').innerHTML = '<p>Series already decided ' + scoreUs() + '–' + scoreOpp() +
        '. Reset to simulate a new one.</p>';
      return;
    }
    var locked = C.lockedIds(state.completed, state.actions);
    var t0 = performance.now();
    var result = C.simulateSeries({
      champions: state.champions,
      lockedIds: Object.keys(locked),
      scoreUs: scoreUs(), scoreOpp: scoreOpp(),
      targetWins: state.targetWins,
      iterations: iterations, seed: seed,
      usBlueNext: ourSideThisGame() === 'blue',
      currentGameWinProb: currentWinProb(),
      weights: weights()
    });
    var ms = performance.now() - t0;
    state.lastSim = result;
    $('sim-timing').textContent = iterations.toLocaleString() + ' series in ' +
      ms.toFixed(0) + ' ms (seed ' + seed + ')';

    var lines = result.scorelines.map(function (s) {
      var weWin = Number(s.scoreline.split('-')[0]) >= state.targetWins;
      return '<div class="bar-row"><span>' + s.scoreline + '</span>' +
        '<div class="bar-track"><div class="bar-fill' + (weWin ? '' : ' lose') +
        '" style="width:' + (s.probability * 100).toFixed(1) + '%"></div></div>' +
        '<span>' + (s.probability * 100).toFixed(1) + '%</span></div>';
    }).join('');

    var forks = result.keyForks.map(function (f) {
      return '<li><strong>' + esc(f.champion.name) + '</strong> (' + f.champion.role + '): in our picks in ' +
        (f.inWinRate * 100).toFixed(1) + '% of series wins vs ' + (f.inLossRate * 100).toFixed(1) +
        '% of losses (' + (f.delta >= 0 ? '+' : '') + (f.delta * 100).toFixed(1) + ' pts)</li>';
    }).join('');

    $('sim-results').innerHTML =
      '<p class="sim-headline">Series win probability: ' + (result.seriesWinProb * 100).toFixed(1) + '%' +
      ' <span class="muted small">(95% CI ' + (result.ci95[0] * 100).toFixed(1) + '–' +
      (result.ci95[1] * 100).toFixed(1) + '%, avg ' + result.avgGames.toFixed(2) + ' games)</span></p>' +
      '<h3>Scoreline distribution (us–opp)</h3>' + lines +
      '<h3>Key forks</h3><p class="muted small">Champions whose presence in our picks most separates wins from losses. Correlation inside the model — a planning signal, not proof.</p><ul>' +
      forks + '</ul>';
  }

  /* --- wiring --- */
  C.ROLES.forEach(function (role) {
    var opt = document.createElement('option');
    opt.value = role; opt.textContent = role;
    $('pool-role').appendChild(opt);
  });
  $('format').addEventListener('change', function () {
    state.targetWins = Number(this.value);
    resetSeries();
  });
  $('first-side').addEventListener('change', function () {
    state.firstSideUs = this.value;
    resetSeries();
  });
  $('reset-series').addEventListener('click', resetSeries);
  $('undo').addEventListener('click', function () { state.actions.pop(); render(); });
  $('auto-draft').addEventListener('click', function () {
    var guard = 0;
    while (currentTurn() && guard++ < 25) {
      var turn = currentTurn();
      var side = actingSide(turn);
      var recs = C.recommend({
        champions: state.champions,
        unavailable: C.unavailableIds(state.completed, state.actions),
        locked: C.lockedIds(state.completed, state.actions),
        phase: turn.phase, actingSide: side,
        filledRoles: filledRolesFor(side),
        gameNumber: gameNumber(), maxGames: maxGames(),
        targetWins: state.targetWins, weights: weights(), limit: 1
      });
      if (!recs.length) break;
      state.actions.push({ phase: turn.phase, team: turn.team, championId: recs[0].champion.id });
    }
    render();
  });
  $('record-us').addEventListener('click', function () { recordGame('us'); });
  $('record-opp').addEventListener('click', function () { recordGame('opp'); });
  $('simulate-game').addEventListener('click', function () {
    var wp = currentWinProb();
    if (wp != null) recordGame(Math.random() < wp ? 'us' : 'opp');
  });
  ['pool-search', 'pool-role', 'pool-available-only'].forEach(function (id) {
    $(id).addEventListener('input', renderPool);
  });
  ['w-comfort', 'w-strength', 'w-future', 'w-side'].forEach(function (id) {
    $(id).addEventListener('input', render);
  });
  $('run-sim').addEventListener('click', runSimulation);

  $('import-file').addEventListener('change', function () {
    var file = this.files[0];
    if (!file) return;
    file.text().then(function (text) {
      var result = C.championsFromCSV(text, state.targetWins);
      var box = $('import-messages');
      if (result.errors.length) {
        box.innerHTML = '<p class="error"><strong>Import rejected — current pool unchanged.</strong></p><ul>' +
          result.errors.map(function (e) { return '<li class="error">' + esc(e) + '</li>'; }).join('') + '</ul>';
        return;
      }
      state.champions = result.champions;
      state.usingSynthetic = false;
      resetSeries();
      box.innerHTML = '<p class="ok">Imported ' + result.champions.length +
        ' champions from your CSV. Series reset.</p>' +
        (result.warnings.length
          ? '<ul>' + result.warnings.map(function (w) {
              return '<li class="warning">⚠ ' + esc(w) + '</li>'; }).join('') + '</ul>'
          : '');
    });
    this.value = '';
  });
  $('export-champions').addEventListener('click', function () {
    download('fearless-champions.csv', C.championsToCSV(state.champions), 'text/csv');
  });
  $('export-plan').addEventListener('click', function () {
    download('fearless-series-plan.csv', C.seriesPlanToCSV(planRows()), 'text/csv');
  });
  $('export-json').addEventListener('click', function () {
    download('fearless-report.json', JSON.stringify({
      generatedAt: new Date().toISOString(),
      dataSource: state.usingSynthetic ? 'synthetic bundled pool' : 'user-imported CSV',
      format: 'Bo' + maxGames(), score: { us: scoreUs(), opp: scoreOpp() },
      plan: planRows(), weights: weights(), simulation: state.lastSim
    }, null, 2), 'application/json');
  });
  $('restore-synthetic').addEventListener('click', function () {
    state.champions = C.createSyntheticChampions();
    state.usingSynthetic = true;
    $('import-messages').innerHTML = '<p class="ok">Synthetic pool restored.</p>';
    resetSeries();
  });

  render();
})();
