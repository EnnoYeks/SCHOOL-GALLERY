import { adminApi } from "./admin-api.js?v=261206admin2";

(() => {
  "use strict";
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
  let busy = false;

  function panelMarkup() {
    return `
      <section class="hshs-intel" id="hshsIntel" aria-labelledby="hshsIntelTitle">
        <header class="hshs-intel-head">
          <div><p class="hshs-intel-kicker">HSHS WORLD · AUTOMATION</p>
          <h2 id="hshsIntelTitle">Intelligence Centre</h2>
          <p>Live operational signals, scheduled reports and privacy-safe AI assistance.</p></div>
          <button class="hshs-intel-btn" id="intelRefresh" type="button">Refresh</button>
        </header>
        <div class="hshs-intel-stats" id="intelStats"><div class="hshs-intel-skeleton">Loading live metrics…</div></div>
        <section class="hshs-intel-card hshs-intel-safety"><div class="hshs-intel-card-head"><div><span>COMMUNITY SAFETY</span><h3>Open report priorities</h3></div></div><p class="hshs-intel-muted">Category counts only. Private report notes are never sent to AI. Every decision stays with a human administrator.</p><div id="intelSafety" class="hshs-intel-safety-grid">Loading report categories…</div></section>
        <p id="intelHealth" class="hshs-intel-footnote" aria-live="polite"></p>
        <div class="hshs-intel-grid">
          <section class="hshs-intel-card">
            <div class="hshs-intel-card-head"><div><span>REPORTING</span><h3>Generate a report</h3></div></div>
            <p>Capture real platform counts for a reporting period. Missing sources are shown as unavailable.</p>
            <div class="hshs-intel-actions">
              <button class="hshs-intel-btn primary" data-report="daily">Daily</button>
              <button class="hshs-intel-btn" data-report="weekly">Weekly</button>
              <button class="hshs-intel-btn" data-report="monthly">Monthly</button>
            </div>
            <p class="hshs-intel-feedback" id="intelReportFeedback" aria-live="polite"></p>
          </section>
          <section class="hshs-intel-card">
            <div class="hshs-intel-card-head"><div><span>AI WRITING</span><h3>Announcement draft</h3></div></div>
            <p>Turn an administrator brief into a draft. Check every fact before publishing. Do not include student personal information.</p>
            <form id="intelDraftForm">
              <textarea id="intelDraftBrief" maxlength="1000" rows="3" placeholder="Describe the school announcement and verified details…" required></textarea>
              <button class="hshs-intel-btn primary" type="submit">Create draft</button>
            </form>
            <div class="hshs-intel-answer" id="intelDraftOutput" aria-live="polite">Drafts are not published automatically.</div>
          </section>
          <section class="hshs-intel-card">
            <div class="hshs-intel-card-head"><div><span>AI ASSISTANT</span><h3>Ask about operations</h3></div></div>
            <p>Ask about aggregate activity, system health or report trends. Do not enter student names, private messages or personal information.</p>
            <form id="intelAskForm">
              <textarea id="intelQuestion" maxlength="500" rows="3" placeholder="What changed in the latest weekly report?" required></textarea>
              <button class="hshs-intel-btn primary" type="submit">Ask assistant</button>
            </form>
            <div class="hshs-intel-answer" id="intelAnswer" aria-live="polite">AI responses are suggestions, not administrative decisions.</div>
          </section>
        </div>
        <section class="hshs-intel-card hshs-intel-history">
          <div class="hshs-intel-card-head"><div><span>AUTOMATION LOG</span><h3>Recent reports and runs</h3></div><div class="hshs-intel-actions"><button class="hshs-intel-btn" id="intelExport" type="button">Export JSON</button><button class="hshs-intel-btn" id="intelPrint" type="button">Print / PDF</button></div></div>
          <div id="intelHistory" class="hshs-intel-table"><p>Loading history…</p></div>
        </section>
        <p class="hshs-intel-footnote">AI never automatically removes content, bans accounts or takes disciplinary action. All moderation decisions remain with an authorised human administrator.</p>
      </section>`;
  }

  function mount() {
    const mountHost = document.getElementById("adminIntelMount");
    const root = mountHost || document.getElementById("adminPanels");
    if (!root || (!mountHost && !root.querySelector(".admin-welcome"))) return;
    if (document.getElementById("hshsIntel")) return;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = panelMarkup();
    root.appendChild(wrapper.firstElementChild);
    const panel = document.getElementById("hshsIntel");
    panel?.querySelector("#intelRefresh")?.addEventListener("click", loadOverview);
    panel?.querySelectorAll("[data-report]").forEach(button =>
      button.addEventListener("click", () => generateReport(button.dataset.report)));
    panel?.querySelector("#intelAskForm")?.addEventListener("submit", askAssistant);
    panel?.querySelector("#intelDraftForm")?.addEventListener("submit", draftAnnouncement);
    panel?.querySelector("#intelExport")?.addEventListener("click", exportReports);
    panel?.querySelector("#intelPrint")?.addEventListener("click", () => window.print());
    loadOverview();
  }

  function metric(label, value, note) {
    const shown = value === null || value === undefined ? "\u2014" : (/^-?\d+(\.\d+)?$/.test(String(value)) ? Number(value).toLocaleString() : String(value));
    return `<article class="hshs-intel-stat"><span>${esc(label)}</span><strong>${esc(shown)}</strong><small>${esc(note || "Live source")}</small></article>`;
  }

  async function loadOverview() {
    const stats = document.getElementById("intelStats");
    const history = document.getElementById("intelHistory");
    if (!stats) return;
    stats.innerHTML = '<div class="hshs-intel-skeleton">Refreshing live data\u2026</div>';
    try {
      const result = await adminApi.intelligenceOverview();
      const m = result.metrics || {};
      stats.innerHTML = [
        metric("Posts", m.posts, "Database count"),
        metric("Photos", m.photos, "Database count"),
        metric("Videos", m.videos, "Database count"),
        metric("Open reports", m.open_reports, "Community queue"),
        metric("R2 objects", m.r2_objects, m.r2_available ? (m.r2_inventory_truncated ? "Partial inventory" : "R2 inventory") : "R2 unavailable"),
        metric("R2 storage", m.r2_bytes == null ? null : (m.r2_bytes / 1048576).toFixed(1) + " MB", m.r2_inventory_truncated ? "Partial inventory" : "Listed object sizes")
      ].join("");
      const reasons=m.report_reasons||{};
      const safety=document.getElementById("intelSafety");
      if(safety){
        const labels=[["private_info","Private information","Priority review"],["bullying","Bullying","Priority review"],["inappropriate","Inappropriate content","Review"],["spam","Spam","Routine review"],["other","Other","Review"]];
        safety.innerHTML=labels.map(([key,label,priority])=>`<div class="hshs-intel-safety-item"><span>${esc(label)}</span><strong>${reasons[key] == null ? "\u2014" : Number(reasons[key]).toLocaleString()}</strong><small>${esc(priority)}</small></div>`).join("");
      }
      const health=document.getElementById("intelHealth");
      if(health) health.textContent=(result.status==="partial" ? "Some sources are unavailable or incomplete. " : "All configured sources responded. ")+(m.warnings||[]).join(" \u00b7 ");
      const reports = result.reports || [];
      const runs = result.runs || [];
      const rows = [
        ...reports.map(r => ({kind:"Report \u00b7 " + r.report_type, date:r.created_at, status:r.status, detail:r.period_start + " \u2192 " + r.period_end})),
        ...runs.map(r => ({kind:"Automation \u00b7 " + r.job_name, date:r.started_at, status:r.status, detail:r.trigger_type}))
      ].sort((a,b) => String(b.date).localeCompare(String(a.date))).slice(0,12);
      history.innerHTML = rows.length ? rows.map(r =>
        `<article class="hshs-intel-history-row"><div><strong>${esc(r.kind)}</strong><small>${esc(r.detail || "")} \u00b7 ${esc(r.date || "")}</small></div><span class="state-${esc(r.status)}">${esc(r.status)}</span></article>`
      ).join("") : '<p class="hshs-intel-muted">No reports or automation runs yet.</p>';
    } catch (error) {
      const detail = (error && error.message) || "Worker /admin/intelligence/overview failed";
      const status = error && error.status;
      const hint = status === 403 ? "Admin auth was rejected (403)." : status === 401 ? "Sign-in token rejected (401)." : status === 0 ? "Worker unreachable." : "Check Worker secrets (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) and that intelligence tables exist.";
      stats.innerHTML = `<p class="hshs-intel-error">Intelligence unavailable. ${esc(detail)}</p><p class="hshs-intel-muted">${esc(hint)}</p>`;
      const safety = document.getElementById("intelSafety");
      if (safety) safety.innerHTML = `<p class="hshs-intel-error">Safety metrics unavailable.</p>`;
      const health = document.getElementById("intelHealth");
      if (health) health.textContent = "Intelligence offline: " + detail;
      if (history) history.innerHTML = `<p class="hshs-intel-error">${esc(detail)}</p>`;
    }
  }

  async function generateReport(type) {
    if (busy) return;
    busy = true;
    const feedback = document.getElementById("intelReportFeedback");
    if (feedback) feedback.textContent = "Generating " + type + " report\u2026";
    try {
      const result = await adminApi.runIntelligence(type);
      if (feedback) feedback.textContent = result.message || "Report generated.";
    } catch (error) {
      if (feedback) feedback.textContent = error.message || "Report generation failed.";
    } finally { busy = false; await loadOverview(); }
  }

  async function draftAnnouncement(event) {
    event.preventDefault();
    const input=document.getElementById("intelDraftBrief");
    const output=document.getElementById("intelDraftOutput");
    const brief=String(input?.value||"").trim();
    if(!brief||!output)return;
    output.textContent="Preparing draft\u2026";
    try {
      const result=await adminApi.draftIntelligence(brief);
      output.textContent=result.draft||"No draft returned.";
    } catch(error) { output.textContent=error.message||"Draft generation unavailable."; }
  }

  async function exportReports() {
    try {
      const result=await adminApi.intelligenceReports();
      const blob=new Blob([JSON.stringify(result.reports||[],null,2)],{type:"application/json"});
      const url=URL.createObjectURL(blob);
      const link=document.createElement("a");
      link.href=url; link.download="hshs-intelligence-reports.json"; link.click();
      URL.revokeObjectURL(url);
    } catch(error) {
      const history=document.getElementById("intelHistory");
      if(history) history.textContent="Export failed: "+error.message;
    }
  }

  async function askAssistant(event) {
    event.preventDefault();
    const input = document.getElementById("intelQuestion");
    const answer = document.getElementById("intelAnswer");
    const question = String(input?.value || "").trim();
    if (!question || !answer) return;
    answer.textContent = "Thinking\u2026";
    try {
      const result = await adminApi.askIntelligence(question);
      answer.textContent = result.answer || "No answer returned.";
    } catch (error) { answer.textContent = error.message || "Assistant unavailable."; }
  }

  const observer = new MutationObserver(() => mount());
  function start() {
    if (document.body) observer.observe(document.body, {childList:true,subtree:true});
    mount();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, {once:true});
  else start();
  document.addEventListener("hshs:auth", () => { setTimeout(start, 0); });
})();
