(function (g) {
  'use strict';
  g.HshsTemplates = g.HshsTemplates || {};
  g.HshsTemplates.chat = `
<main class="hshs-chat-page" id="hshsChatPage" aria-label="HSHS World chat">
  <div class="chat-shell">
    <aside class="chat-sidebar" aria-label="Conversations">
      <header class="sidebar-header">
        <div class="cb-inbox-title">
          <a class="cb-inbox-back" href="/" aria-label="Back to home"><i class="fas fa-chevron-left" aria-hidden="true"></i></a>
          <h1>Messages</h1>
        </div>
        <button type="button" class="icon-btn" id="hshsComposeTop" aria-label="New chat"><i class="fas fa-plus" aria-hidden="true"></i></button>
      </header>

      <div class="chat-banner" id="hshsChatBanner" hidden></div>

      <div class="search-box">
        <i class="fas fa-magnifying-glass" aria-hidden="true"></i>
        <input id="hshsChatSearch" type="search" placeholder="Search people or chats" aria-label="Search people or chats" autocomplete="off">
        <button type="button" id="hshsSearchClear" aria-label="Clear search" hidden><i class="fas fa-xmark" aria-hidden="true"></i></button>
      </div>

      <nav class="chat-filters" id="hshsChatFilters" aria-label="Chat filters">
        <button type="button" class="chat-filter is-on" data-filter="all">All</button>
        <button type="button" class="chat-filter" data-filter="unread">Unread</button>
        <button type="button" class="chat-filter" data-filter="groups">Groups</button>
      </nav>

      <section class="chat-list-view" id="hshsChatListView">
        <div class="chat-section-head" id="hshsChatSectionHead">
          <span>RECENT</span>
          <button type="button" id="hshsMarkRead" hidden>Mark all read</button>
        </div>
        <div class="chat-list" id="hshsChatList" data-hshs-state="loading">
          <div class="msg-skel" aria-hidden="true"><i></i><span><b></b><em></em></span></div>
          <div class="msg-skel" aria-hidden="true"><i></i><span><b></b><em></em></span></div>
          <div class="msg-skel" aria-hidden="true"><i></i><span><b></b><em></em></span></div>
          <div class="msg-skel" aria-hidden="true"><i></i><span><b></b><em></em></span></div>
        </div>
      </section>
    </aside>

    <section class="chat-main-panel">
      <header class="chat-home-head" aria-hidden="true"></header>

      <section class="chat-thread" id="hshsThread" hidden aria-label="Conversation">
        <header class="chat-thread-head">
          <button type="button" class="chat-icon-btn" id="hshsThreadBack" aria-label="Back to chats"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>
          <a class="chat-thread-person" id="hshsThreadProfileLink" href="#">
            <span class="chat-thread-avatar-wrap">
              <span class="chat-avatar chat-avatar-lg" id="hshsThreadAvatar"></span>
              <i class="chat-status-dot" id="hshsThreadOnline" hidden aria-hidden="true"></i>
            </span>
            <span class="chat-thread-who">
              <strong id="hshsThreadName">HSHS Student</strong>
              <small id="hshsThreadMeta">Offline</small>
            </span>
          </a>
          <div class="cb-head-actions">
            <button type="button" class="chat-icon-btn" id="hshsThreadSearchBtn" aria-label="Search in conversation" aria-expanded="false"><i class="fas fa-magnifying-glass" aria-hidden="true"></i></button>
            <button type="button" class="chat-icon-btn" id="hshsThreadMenu" aria-label="Conversation info"><i class="fas fa-circle-info" aria-hidden="true"></i></button>
          </div>
        </header>

        <div class="cb-thread-search" id="hshsThreadSearchBar" hidden>
          <input id="hshsThreadSearchInput" type="search" placeholder="Search messages..." aria-label="Search messages in this conversation" autocomplete="off">
          <button type="button" id="hshsThreadSearchClose" aria-label="Close message search"><i class="fas fa-xmark" aria-hidden="true"></i></button>
        </div>

        <div class="chat-thread-body" id="hshsThreadMsgs" hidden role="log" aria-live="polite" aria-relevant="additions"></div>

        <div class="chat-empty-thread" id="hshsThreadWelcome" hidden>
          <div class="chat-empty-orb"><i class="fas fa-comments" aria-hidden="true"></i></div>
          <strong>Start the conversation</strong>
          <p>Say something simple to get the chat started.</p>
          <button type="button" class="chat-wave-btn" id="hshsSayHi">Say hi</button>
        </div>

        <div class="cb-typing-row" id="hshsThreadTyping" hidden aria-live="polite">
          <span class="msg-bubble-av" id="hshsTypingAvatar" aria-hidden="true"></span>
          <span class="cb-typing-pill">
            <span class="cb-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <span id="hshsTypingLabel">Typing…</span>
          </span>
        </div>

        <div class="chat-composer-wrap">
          <div class="chat-quick-row" id="hshsChatQuick" hidden>
            <button type="button" data-quick="Hey! 👋">Hey! 👋</button>
            <button type="button" data-quick="How's school?">How's school?</button>
            <button type="button" data-quick="You coming?">You coming?</button>
            <button type="button" data-quick="On my way">On my way</button>
          </div>
          <form class="chat-composer" id="hshsThreadForm" autocomplete="off">
            <button type="button" class="cb-attach-btn" id="hshsAttachBtn" aria-label="Quick replies" aria-expanded="false"><i class="fas fa-plus" aria-hidden="true"></i></button>
            <div class="cb-input-pill">
              <input id="hshsThreadInput" type="text" maxlength="2000" placeholder="Type a message..." enterkeyhint="send" aria-label="Type a message">
              <button type="button" class="chat-emoji-btn" id="hshsEmojiBtn" aria-label="Emoji"><i class="far fa-face-smile" aria-hidden="true"></i></button>
            </div>
            <button type="submit" class="chat-send-btn" id="hshsSendBtn" aria-label="Send message"><i class="fas fa-paper-plane" aria-hidden="true"></i></button>
            <div class="chat-emoji-sheet" id="hshsEmojiSheet" hidden></div>
          </form>
        </div>
      </section>

      <section class="chat-compose" id="hshsComposeSheet" hidden aria-label="New chat">
        <div class="chat-compose-head">
          <button type="button" class="chat-icon-btn" id="hshsComposeBack" aria-label="Back"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>
          <div><strong>New chat</strong></div>
          <button type="button" class="chat-icon-btn" id="hshsComposeClose" aria-label="Close"><i class="fas fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div class="chat-compose-search">
          <i class="fas fa-magnifying-glass" aria-hidden="true"></i>
          <input id="hshsComposeSearch" type="search" placeholder="Find a classmate or group..." aria-label="Find a classmate" autocomplete="off">
        </div>
        <div class="chat-compose-results" id="hshsComposeResults"></div>
      </section>
    </section>

    <aside class="chat-panel" id="hshsChatPanel" aria-label="Chat overview">
      <div class="profile-card">
        <div class="avatar avatar-blue avatar-xl">H</div>
        <h3>Select a conversation</h3>
        <p>Choose a classmate or group room to start chatting.</p>
      </div>
      <div class="info-card">
        <div class="stat"><strong id="hshsChatStatChats">–</strong><span>Chats</span></div>
        <div class="stat"><strong id="hshsChatStatUnread">–</strong><span>Unread</span></div>
        <div class="stat"><strong id="hshsChatStatGroups">–</strong><span>Groups</span></div>
      </div>
      <div class="quick-actions">
        <button type="button" id="hshsPanelCompose">New chat</button>
        <a href="/login/">Sign in</a>
      </div>
    </aside>
  </div>

  <div class="cb-info-backdrop" id="hshsThreadInfoBackdrop" hidden></div>
  <aside class="cb-info-sheet" id="hshsThreadInfoSheet" hidden role="dialog" aria-modal="true" aria-label="Conversation info">
    <div class="cb-info-handle" aria-hidden="true"></div>
    <div class="cb-info-hero">
      <span class="cb-info-av" id="hshsInfoAvatar"></span>
      <strong id="hshsInfoName">HSHS Student</strong>
      <small id="hshsInfoMeta">Offline</small>
    </div>
    <div class="cb-info-actions">
      <a class="cb-info-action" id="hshsInfoProfileLink" href="#"><i class="fas fa-user" aria-hidden="true"></i><span>View profile</span></a>
      <button type="button" class="cb-info-action" id="hshsInfoSearchBtn"><i class="fas fa-magnifying-glass" aria-hidden="true"></i><span>Search messages</span></button>
      <button type="button" class="cb-info-action" id="hshsInfoBackBtn"><i class="fas fa-arrow-left" aria-hidden="true"></i><span>Back to inbox</span></button>
      <button type="button" class="cb-info-action" id="hshsInfoCloseBtn"><i class="fas fa-xmark" aria-hidden="true"></i><span>Close</span></button>
    </div>
  </aside>

  <div class="cb-lightbox" id="hshsMediaLightbox" hidden role="dialog" aria-modal="true" aria-label="Image preview">
    <button type="button" class="cb-lightbox-close" id="hshsMediaLightboxClose" aria-label="Close image preview"><i class="fas fa-xmark" aria-hidden="true"></i></button>
    <img id="hshsMediaLightboxImg" alt="Shared image preview" referrerPolicy="no-referrer">
  </div>
</main>`;
})(typeof window !== 'undefined' ? window : this);
