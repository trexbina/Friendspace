(function () {
  var POLL_INTERVAL = 5000;

  function resolveEndpoint() {
    try {
      var scriptEl = document.currentScript;
      if (!scriptEl) {
        var candidates = document.querySelectorAll('script[src*="messages-badge.js"]');
        scriptEl = candidates[candidates.length - 1] || candidates[0];
      }
      if (scriptEl) {
        var scriptUrl = new URL(scriptEl.getAttribute('src'), window.location.href);
        return new URL('../Message/getUnreadCount.php', scriptUrl).toString();
      }
    } catch (err) {
      console.warn('messages-badge: unable to resolve endpoint', err);
    }
    return 'Message/getUnreadCount.php';
  }

  function init() {
    var badge = document.getElementById('messages-unread-badge');
    if (!badge) {
      return;
    }

    var endpoint = resolveEndpoint();
    var link = badge.closest('.nav-msg-link') || document.querySelector('.nav-msg-link');
    var lastValue = null;
    var pending = false;
    var timerId = null;

    function setBadge(value) {
      if (value > 0) {
        var label = value > 99 ? '99+' : String(value);
        badge.textContent = label;
        badge.hidden = false;
        if (link) {
          link.setAttribute('data-unread', label);
        }
      } else {
        badge.textContent = '0';
        badge.hidden = true;
        if (link) {
          link.removeAttribute('data-unread');
        }
      }
    }

    function fetchUnread() {
      if (pending) {
        return;
      }
      pending = true;
      fetch(endpoint, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Accept': 'application/json' },
      })
        .then(function (response) {
          if (response.status === 401) {
            setBadge(0);
            throw new Error('Unauthenticated');
          }
          return response.json();
        })
        .then(function (payload) {
          if (!payload || payload.success === false) {
            throw new Error((payload && payload.error) || 'Failed to load unread count');
          }
          var parsed = parseInt(payload.unread_total, 10);
          var total = Number.isFinite(parsed) ? parsed : 0;
          if (lastValue !== total) {
            lastValue = total;
            setBadge(total);
          }
        })
        .catch(function (err) {
          console.warn('messages-badge: fetch failed', err);
        })
        .finally(function () {
          pending = false;
        });
    }

    function startPolling() {
      if (timerId) {
        clearInterval(timerId);
      }
      timerId = setInterval(fetchUnread, POLL_INTERVAL);
    }

    fetchUnread();
    startPolling();

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        fetchUnread();
      }
    });

    window.addEventListener('beforeunload', function () {
      if (timerId) {
        clearInterval(timerId);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
