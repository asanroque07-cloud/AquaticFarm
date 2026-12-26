// Landing page: icons, install help, bubbles, and service worker.
(function () {
  'use strict';

  var ICONS = {
    download: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>',
    play: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z"/></svg>',
    bowl: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M8 11c0-3 1.7-5 4-5s4 2 4 5"/><path d="M9 20h6"/><path d="M10.5 14.5c.8.8 2.2.8 3 0"/></svg>',
    heart: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-9.7A4.3 4.3 0 0 1 12 8a4.3 4.3 0 0 1 7.5 2.8c0 5.1-7.5 9.7-7.5 9.7z"/></svg>',
    tank: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="14" rx="2"/><path d="M3.5 14c2 0 2.5-1.2 4.5-1.2s2.5 1.2 4.5 1.2 2.5-1.2 4.5-1.2 2.5 1.2 3.5 1.2"/><path d="M7 21h10"/><path d="M9 21v-3M15 21v-3"/></svg>'
  };

  var howBtn = document.getElementById('howBtn');
  var installNote = document.getElementById('installNote');
  var help = document.getElementById('installHelp');
  var helpClose = document.getElementById('helpClose');
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);

  document.querySelectorAll('[data-ico]').forEach(function (el) {
    el.innerHTML = ICONS[el.getAttribute('data-ico')] || '';
  });

  // Tell each device which file or path works for it.
  if (isIOS) installNote.textContent = 'The app file is for Android. On iPhone and iPad, use Play in browser, then Add to Home Screen.';
  else if (isAndroid) installNote.textContent = 'Android app file (.apk), 1.0 MB. Free. Works offline.';
  else installNote.textContent = 'Android app file (.apk), 1.0 MB. Free. Works offline. Copy it to an Android phone to install.';

  function setHelp(open) {
    help.hidden = !open;
    howBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    howBtn.textContent = open ? 'Hide install steps' : 'How to install';
    if (open) {
      var order = isIOS ? ['ios', 'android', 'desktop'] : isAndroid ? ['android', 'ios', 'desktop'] : ['desktop', 'android', 'ios'];
      order.forEach(function (os, i) {
        var el = help.querySelector('[data-os="' + os + '"]');
        if (el) el.style.order = String(i);
      });
      if (help.scrollIntoView) help.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  howBtn.addEventListener('click', function () {
    var willOpen = help.hidden;
    setHelp(willOpen);
    if (willOpen) helpClose.focus();
  });

  helpClose.addEventListener('click', function () { setHelp(false); howBtn.focus(); });

  // Small rising bubbles for the ocean backdrop.
  var wrap = document.getElementById('bubbles');
  for (var i = 0; i < 14; i++) {
    var b = document.createElement('i');
    b.style.left = (4 + Math.random() * 92).toFixed(2) + '%';
    b.style.animationDelay = (-Math.random() * 18).toFixed(2) + 's';
    b.style.animationDuration = (11 + Math.random() * 12).toFixed(2) + 's';
    b.style.setProperty('--size', (4 + Math.random() * 10).toFixed(1) + 'px');
    wrap.appendChild(b);
  }

  // Register the service worker so the browser version opens offline too.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
