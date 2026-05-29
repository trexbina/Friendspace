(function () {
  const listEl = document.querySelector('.activity-list');
  const containerEl = document.querySelector('.activity-container');
  const emptyEl = document.createElement('div');
  const EMPTY_MESSAGE = 'No activity yet. You will see new notifications here.';
  emptyEl.className = 'activity-empty';
  emptyEl.textContent = EMPTY_MESSAGE;
  const MARK_READ_URL = 'activity_mark_read.php';

  const state = {
    items: [],
    unsubscribe: null,
    isLoading: false
  };

  function resolveProfilePicPath(rawValue) {
    var fallback = '../uploads/profile_photos/default-profile-pic.png';
    if (!rawValue || typeof rawValue !== 'string') {
      return fallback;
    }
    var value = rawValue.trim();
    if (!value) {
      return fallback;
    }
    if (/^https?:\/\//i.test(value)) {
      return value;
    }
    if (value.startsWith('../') || value.startsWith('/')) {
      return value;
    }
    if (value.startsWith('./')) {
      value = value.slice(2);
    }
    return '../' + value.replace(/^\/+/, '');
  }

  function resolveTargetUrl(target) {
    if (!target || typeof target !== 'object') {
      return null;
    }

    if (target.kind === 'post') {
      const postId = target.post_id;
      if (!postId) {
        return null;
      }
      const params = new URLSearchParams();
      params.set('highlight_post', postId);
      if (target.comment_id) {
        params.set('highlight_comment', target.comment_id);
      }
      const query = params.toString();
      if (target.is_own_wall) {
        return '../dashboard.php' + (query ? '?' + query : '');
      }
      if (target.wall_user_id) {
        return (
          '../friend_profile.php?id=' +
          encodeURIComponent(target.wall_user_id) +
          (query ? '&' + query : '')
        );
      }
      return null;
    }

    if (target.kind === 'profile' && target.user_id) {
      return '../friend_profile.php?id=' + encodeURIComponent(target.user_id);
    }

    if (target.kind === 'friendlist') {
      const anchor = target.friend_id ? '#requests' : '';
      return '../friendlist.php' + anchor;
    }

    return null;
  }

  function decorateItem(li, item) {
    if (!li) {
      return;
    }
    const target = item && typeof item === 'object' ? item.target : null;
    li._activityItem = item || null;
    li._activityTarget = target && typeof target === 'object' ? target : null;
    li._activityId = item && item.id ? Number(item.id) : null;

    if (li._activityTarget) {
      li.tabIndex = 0;
      li.classList.add('activity-item--clickable');
    } else {
      li.tabIndex = -1;
      li.classList.remove('activity-item--clickable');
    }

    const isRead = !!(item && item.is_read);
    li.classList.toggle('activity-item--read', isRead);
  }

  function markNotificationsRead(ids) {
    if (!Array.isArray(ids) || !ids.length) {
      return Promise.resolve();
    }
    const payload = { notification_ids: ids };
    return fetch(MARK_READ_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'same-origin'
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Failed to mark notifications read');
        }
        return response.json();
      })
      .catch(function (error) {
        console.error('Mark read error', error);
      })
      .finally(function () {
        if (window.NotificationStream && typeof window.NotificationStream.refresh === 'function') {
          window.NotificationStream.refresh().catch(function () {});
        }
      });
  }

  function extractParentItem(node) {
    if (!node) {
      return null;
    }
    return node.closest('.activity-item');
  }

  function markItemAsRead(li) {
    if (!li || !li._activityItem || li._activityItem.is_read) {
      return;
    }
    const id = li._activityId;
    if (!id) {
      return;
    }
    li._activityItem.is_read = true;
    li.classList.add('activity-item--read');
    markNotificationsRead([id]);
  }

  function navigateToTarget(target) {
    const url = resolveTargetUrl(target);
    if (!url) {
      return;
    }
    window.location.href = url;
  }

  function onListClick(event) {
    const li = extractParentItem(event.target);
    if (!li || !li._activityTarget) {
      return;
    }
    markItemAsRead(li);
    navigateToTarget(li._activityTarget);
  }

  function onListKeydown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return;
    }
    const li = extractParentItem(event.target);
    if (!li || !li._activityTarget) {
      return;
    }
    event.preventDefault();
    markItemAsRead(li);
    navigateToTarget(li._activityTarget);
  }

  function formatTimeAgo(timestamp) {
    if (!timestamp) {
      return '';
    }
    const created = new Date(timestamp);
    if (Number.isNaN(created.getTime())) {
      return '';
    }

    const now = new Date();
    const diffMs = now - created;
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) {
      return 'Just now';
    }
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) {
      return diffMin === 1 ? '1 minute ago' : diffMin + ' minutes ago';
    }
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) {
      return diffHr === 1 ? '1 hour ago' : diffHr + ' hours ago';
    }
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) {
      return diffDay === 1 ? 'Yesterday' : diffDay + ' days ago';
    }
    return created.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: created.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
      hour: 'numeric',
      minute: '2-digit'
    });
  }

  function clearList() {
    if (!listEl) {
      return;
    }
    while (listEl.firstChild) {
      listEl.removeChild(listEl.firstChild);
    }
  }

  function renderActivities() {
    if (!listEl || !containerEl) {
      return;
    }

    clearList();
    emptyEl.textContent = EMPTY_MESSAGE;

    if (!state.items.length) {
      if (!containerEl.contains(emptyEl)) {
        containerEl.appendChild(emptyEl);
      }
      return;
    }

    if (containerEl.contains(emptyEl)) {
      containerEl.removeChild(emptyEl);
    }

    state.items.forEach(function (item) {
      const li = document.createElement('li');
      li.className = 'activity-item';

      const avatar = document.createElement('div');
      avatar.className = 'user-icon';
      avatar.title = item.actor && item.actor.name ? item.actor.name : '';

      // Insert profile picture image into the avatar container so notifications show user photos
      const actorPicPath = resolveProfilePicPath(item.actor && item.actor.profile_pic);
      const imgEl = document.createElement('img');
      imgEl.src = actorPicPath;
      imgEl.alt = (item.actor && item.actor.name) ? item.actor.name : 'User';
      imgEl.className = 'friend-connection-img';
      avatar.appendChild(imgEl);

      const body = document.createElement('div');
      body.className = 'activity-body';

      const headerRow = document.createElement('div');
      headerRow.className = 'activity-header-row';

      const name = document.createElement('span');
      name.className = 'user-name';
      const actorName = item.actor && item.actor.name ? item.actor.name : 'Someone';
      name.textContent = actorName;

      const time = document.createElement('span');
      time.className = 'timestamp';
      const timestampSource = item.timestamp_iso || item.created_at;
      time.textContent = formatTimeAgo(timestampSource);

      headerRow.appendChild(name);
      headerRow.appendChild(time);

      const message = document.createElement('p');
      message.className = 'notification-message';
      message.textContent = item.message;

      body.appendChild(headerRow);
      body.appendChild(message);

      li.appendChild(avatar);
      li.appendChild(body);
      decorateItem(li, item);

      listEl.appendChild(li);
    });
  }

  function setLoading(loading) {
    state.isLoading = loading;
    if (!containerEl) {
      return;
    }
    if (loading) {
      containerEl.classList.add('activity-loading');
    } else {
      containerEl.classList.remove('activity-loading');
    }
  }

  function handleStreamUpdate(items) {
    state.items = Array.isArray(items) ? items.slice() : [];
    setLoading(false);
    renderActivities();
  }

  function subscribeToStream() {
    if (typeof window.NotificationStream === 'undefined') {
      console.warn('NotificationStream is not available.');
      return;
    }
    if (state.unsubscribe) {
      state.unsubscribe();
    }
    state.unsubscribe = window.NotificationStream.subscribe(handleStreamUpdate);
  }

  function cleanup() {
    if (state.unsubscribe) {
      state.unsubscribe();
      state.unsubscribe = null;
    }
    if (listEl) {
      listEl.removeEventListener('click', onListClick);
      listEl.removeEventListener('keydown', onListKeydown);
    }
  }

  function init() {
    if (!listEl || !containerEl) {
      return;
    }
    setLoading(true);
    if (listEl) {
      listEl.addEventListener('click', onListClick);
      listEl.addEventListener('keydown', onListKeydown);
    }
    subscribeToStream();
  }

  document.addEventListener('DOMContentLoaded', init);
  window.addEventListener('beforeunload', cleanup);

  // After rendering, highlight the comment if needed, but do not scroll unless not visible at top
  const params = new URLSearchParams(window.location.search);
  const highlightCommentId = params.get('highlight_comment');
  if (highlightCommentId && commentsSection) {
    const selectorFragment = (typeof CSS !== 'undefined' && CSS.escape)
      ? CSS.escape(highlightCommentId.trim())
      : highlightCommentId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    const selector = `.comment-item[data-comment-id="${selectorFragment}"]`;
    const commentEl = commentsSection.querySelector(selector);
    if (commentEl) {
      commentEl.classList.add('comment-highlight');
      // Only scroll if not already at the top
      const items = Array.from(commentsSection.querySelectorAll('.comment-item'));
      if (items.length && items[0] !== commentEl) {
        commentEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setTimeout(() => commentEl.classList.remove('comment-highlight'), 4000);
    }
  }
})();
