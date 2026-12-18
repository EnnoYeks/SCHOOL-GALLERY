(function(g){'use strict';g.HshsTemplates=g.HshsTemplates||{};g.HshsTemplates['polls']=`
<main class="hshs-polls-page">
  <header class="clear-head"><h1>Polls</h1><button type="button" class="clear-action" id="createPollBtn">New poll</button></header>

  <nav class="polls-tabs" aria-label="Poll sections">
    <a class="is-active" href="#active"><i class="fas fa-fire"></i><span>Live now</span></a>
    <a href="#results"><i class="fas fa-chart-pie"></i><span>Results</span></a>
    <a href="#closed"><i class="fas fa-clock-rotate-left"></i><span>Past polls</span></a>
  </nav>

  <section class="polls-content" id="active">
    <div class="polls-heading"><h2>Live now</h2></div>
    <div id="activePollsList" class="poll-grid" aria-live="polite"></div>
  </section>

  <section class="polls-content polls-results-strip" id="results">
    <div class="polls-heading">
      <div><h2>Results</h2></div>
      <span class="poll-stat-pill" id="pollCount">0 live polls</span>
    </div>
    <div id="pollSnapshot" class="poll-snapshot"></div>
  </section>

  <section class="polls-content" id="closed">
    <div class="polls-heading">
      <div><span class="polls-kicker">THE ARCHIVE</span><h2>Past polls</h2><p>See what HSHS has asked and answered before.</p></div>
    </div>
    <div id="closedPollsList" class="poll-grid" aria-live="polite"></div>
  </section>

  <section class="clear-card">
    <h2>Ask the school something</h2>
    <button type="button" class="clear-action" id="pollCtaButton">Suggest a poll</button>
  </section>
</main>`;})(typeof window!=='undefined'?window:this);