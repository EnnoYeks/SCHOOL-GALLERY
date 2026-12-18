(function (g) {
  'use strict';
  g.HshsTemplates = g.HshsTemplates || {};
  g.HshsTemplates.contact = `
<main class="hshs-contact-page" id="hshsContactRoot">
  <header class="clear-head"><h1>Contact</h1></header>
  <section class="clear-card">
    <h2>School office</h2>
    <div class="clear-metrics">
      <p><span>Email</span><a class="hshs-contact-link" href="mailto:info@hshs.ac.ug">info@hshs.ac.ug</a></p>
      <p><span>Phone</span><a class="hshs-contact-link" href="tel:+256200946933">+256 200 946933</a></p>
      <p><span>Place</span><span>Bududa, Kikholo</span></p>
    </div>
  </section>
  <section class="clear-card hshs-contact-form">
    <h2>Send a message</h2>
    <form id="contactForm" novalidate>
      <label>Full name<input id="contactName" name="name" type="text" autocomplete="name" required placeholder="Your name"></label>
      <label>Email<input id="contactEmail" name="email" type="email" autocomplete="email" required placeholder="you@example.com"></label>
      <label>Subject<input id="contactSubject" name="subject" type="text" required placeholder="What is this about?"></label>
      <label>Category
        <select id="contactCategory" name="category">
          <option value="">Select a category</option>
          <option>General Inquiry</option>
          <option>Technical Support</option>
          <option>Feature Request</option>
          <option>Bug Report</option>
          <option>Other</option>
        </select>
      </label>
      <label>Message<textarea id="contactMessage" name="message" required placeholder="Tell us what happened."></textarea></label>
      <button id="contactSubmit" class="clear-action" type="submit">Send</button>
      <div class="hshs-contact-status" id="contactStatus" role="status" aria-live="polite"></div>
    </form>
  </section>
  <section class="clear-card hshs-contact-faq">
    <h2>Common questions</h2>
    <details><summary>How do I upload?</summary><p>Use Post in the bottom bar to add a school photo or video.</p></details>
    <details><summary>How do I change privacy?</summary><p>Open Settings for the privacy and alert choices on your account.</p></details>
    <details><summary>Can I delete a post?</summary><p>Posts you own can be managed from the post controls on that item.</p></details>
    <details><summary>Something is not working</summary><p>Say which page you were on and what you expected. A screenshot helps.</p></details>
  </section>
</main>`;
})(typeof window !== 'undefined' ? window : this);
