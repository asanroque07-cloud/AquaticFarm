// Landing page: install flow, small icons, bubbles, and service worker.
(function () {
  'use strict';

  var ICONS = {
    download: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>',
    play: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z"/></svg>',
    bowl: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M8 11c0-3 1.7-5 4-5s4 2 4 5"/><path d="M9 20h6"/><path d="M10.5 14.5c.8.8 2.2.8 3 0"/></svg>',
    heart: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-9.7A4.3 4.3 0 0 1 12 8a4.3 4.3 0 0 1 7.5 2.8c0 5.1-7.5 9.7-7.5 9.7z"/></svg>',
    tank: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="14" rx="2"/><path d="M3.5 14c2 0 2.5-1.2 4.5-1.2s2.5 1.2 4.5 1.2 2.5-1.2 4.5-1.2 2.5 1.2 3.5 1.2"/><path d="M7 21h10"/><path d="M9 21v-3M15 21v-3"/></svg>'
  };

  var installBtn = document.getElementById('installBtn');
  var installLabel = document.getElementById('installLabel');
  var installNote = document.getElementById('installNote');
  var help = document.getElementById('installHelp');
  var helpClose = document.getElementById('helpClose');
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var deferred = null;

  document.querySelectorAll('[data-ico]').forEach(function (el) {
    el.innerHTML = ICONS[el.getAttribute('data-ico')] || '';
  });

  if (isIOS) installNote.textContent = 'On iPhone or iPad: tap Share, then Add to Home Screen.';
  else if (isAndroid) installNote.textContent = 'On Android: tap Install, or use the browser menu.';
  else installNote.textContent = 'Free. Installs to your computer or phone home screen. Works offline.';

  if (standalone) {
    installLabel.textContent = 'Open the game';
    installBtn.classList.add('is-done');
    installNote.textContent = 'You are inside the AquaHaven app.';
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    installBtn.classList.add('is-ready');
  });

  window.addEventListener('appinstalled', function () {
    deferred = null;
    installBtn.classList.remove('is-ready');
    installBtn.classList.add('is-done');
    installLabel.textContent = 'App installed';
    installNote.textContent = 'AquaHaven is on your home screen. Open it any time.';
    help.hidden = true;
  });

  function showHelp() {
    var order = isIOS ? ['ios', 'android', 'desktop'] : isAndroid ? ['android', 'ios', 'desktop'] : ['desktop', 'android', 'ios'];
    order.forEach(function (os, i) {
      var el = help.querySelector('[data-os="' + os + '"]');
      if (el) el.style.order = String(i);
    });
    help.hidden = false;
    if (help.scrollIntoView) help.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    helpClose.focus();
  }

  installBtn.addEventListener('click', function () {
    if (standalone) { window.location.href = 'play.html'; return; }
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          installBtn.classList.add('is-done');
          installLabel.textContent = 'App installed';
        }
        deferred = null;
        installBtn.classList.remove('is-ready');
      });
      return;
    }
    if (help.hidden) showHelp(); else help.hidden = true;
  });

  helpClose.addEventListener('click', function () { help.hidden = true; installBtn.focus(); });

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

  // Register the service worker so the installed app opens offline.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
