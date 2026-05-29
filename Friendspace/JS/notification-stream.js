(function () {
  if (window.NotificationStream) {
    return;
  }

  const currentScript = document.currentScript;
  let basePath = '/';
  let origin = window.location.origin;

  if (currentScript) {
    try {
      const scriptUrl = new URL(currentScript.src, window.location.href);
      origin = scriptUrl.origin;
      const match = scriptUrl.pathname.match(/^(.*\/)JS\/notification-stream\.js/i);
      if (match && match[1]) {
        basePath = match[1];
      }
    } catch (error) {
      console.warn('NotificationStream: unable to derive base path', error);
    }
  }

  function buildUrl(relativePath) {
    const cleanRelative = relativePath.replace(/^\/+/, '');
    return origin + basePath + cleanRelative;
  }

  const FEED_URL = buildUrl('activity/activity_feed.php');
  const STREAM_URL = buildUrl('eventSource/activity_stream.php');
  const POLL_INTERVAL = 15000;
  const RECONNECT_DELAY = 5000;
  const MAX_ITEMS = 100;

  const state = {
    items: [],
    maxId: 0,
    source: null,
    pollTimer: null,
    retryTimer: null,
    initialized: false,
    loadingPromise: null
  };

  const subscribers = new Set();

  function notifySubscribers() {
    const snapshot = state.items.slice();
    subscribers.forEach(function (handler) {
      try {
        handler(snapshot);
      } catch (error) {
        console.error('NotificationStream subscriber error', error);
      }
    });
  }

  function updateItems(items, replace) {
    if (!Array.isArray(items)) {
      return;
    }

    if (replace) {
      state.items = items.slice();
    } else {
      items.forEach(function (incoming) {
        const existingIndex = state.items.findIndex(function (entry) {
          return entry.id === incoming.id;
        });
        if (existingIndex >= 0) {
          state.items[existingIndex] = incoming;
        } else {
          state.items.unshift(incoming);
        }
      });
    }

    state.items.sort(function (a, b) {
      return (b.id || 0) - (a.id || 0);
    });

    if (state.items.length > MAX_ITEMS) {
      state.items.length = MAX_ITEMS;
    }

    const startingMax = replace ? 0 : state.maxId;
    state.maxId = state.items.reduce(function (max, item) {
      return item.id && item.id > max ? item.id : max;
    }, startingMax);

    notifySubscribers();
  }

  function fetchLatest() {
    if (state.loadingPromise) {
      return state.loadingPromise;
    }

    state.loadingPromise = fetch(FEED_URL, { credentials: 'same-origin' })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Failed to fetch notifications');
        }
        return response.json();
      })
      .then(function (payload) {
        if (!payload.success) {
          throw new Error(payload.message || 'Unable to fetch notifications');
        }
        updateItems(Array.isArray(payload.data) ? payload.data : [], true);
      })
      .catch(function (error) {
        console.error('NotificationStream fetch error', error);
        throw error;
      })
      .finally(function () {
        state.loadingPromise = null;
      });

    return state.loadingPromise;
  }

  function stopEventSource() {
    if (state.source) {
      state.source.close();
      state.source = null;
    }
  }

  function stopPolling() {
    if (state.pollTimer) {
      window.clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }

  function cleanup() {
    stopEventSource();
    stopPolling();
    if (state.retryTimer) {
      window.clearTimeout(state.retryTimer);
      state.retryTimer = null;
    }
  }

  function scheduleReconnect() {
    stopEventSource();
    if (state.retryTimer) {
      return;
    }
    state.retryTimer = window.setTimeout(function () {
      state.retryTimer = null;
      if (!window.EventSource) {
        startPolling();
        return;
      }
      stopPolling();
      startEventSource();
    }, RECONNECT_DELAY);
  }

  function handleNotificationEvent(event) {
    if (!event || !event.data) {
      return;
    }
    try {
      const payload = JSON.parse(event.data);
      updateItems([payload], false);
    } catch (error) {
      console.error('NotificationStream parse error', error);
    }
  }

  function startEventSource() {
    if (!window.EventSource) {
      startPolling();
      return;
    }
    if (state.source) {
      return;
    }

    const params = new URLSearchParams();
    if (state.maxId > 0) {
      params.set('last_id', String(state.maxId));
    }
    const url = STREAM_URL + (params.toString() ? '?' + params.toString() : '');
    const source = new EventSource(url);
    state.source = source;

    source.addEventListener('notification', handleNotificationEvent);
    source.addEventListener('checkpoint', function (event) {
      if (!event || !event.data) {
        return;
      }
      try {
        const data = JSON.parse(event.data);
        if (typeof data.last_id === 'number' && data.last_id > state.maxId) {
          state.maxId = data.last_id;
        }
      } catch (error) {
        console.warn('NotificationStream checkpoint error', error);
      }
    });

    source.addEventListener('complete', function () {
      scheduleReconnect();
    });

    source.onerror = function (error) {
      console.error('NotificationStream stream error', error);
      scheduleReconnect();
    };
  }

  function startPolling() {
    stopEventSource();
    if (state.pollTimer) {
      return;
    }
    state.pollTimer = window.setInterval(function () {
      fetchLatest().catch(function () {
        // Errors already logged.
      });
    }, POLL_INTERVAL);
  }

  function ensureStarted() {
    if (state.initialized) {
      return;
    }
    state.initialized = true;
    fetchLatest()
      .catch(function () {
        // already logged
      })
      .finally(function () {
        startEventSource();
      });
  }

  function subscribe(handler) {
    if (typeof handler !== 'function') {
      return function () {};
    }
    subscribers.add(handler);
    handler(state.items.slice());
    ensureStarted();
    return function () {
      subscribers.delete(handler);
    };
  }

  window.NotificationStream = {
    subscribe: subscribe,
    getItems: function () {
      return state.items.slice();
    },
    refresh: function () {
      return fetchLatest();
    },
    stop: cleanup
  };

  ensureStarted();
  window.addEventListener('beforeunload', cleanup);
})();
