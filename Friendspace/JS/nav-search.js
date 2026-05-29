(function () {
  var SEARCH_ENDPOINT = 'friendlist.php?action=search&q=';
  var DEBOUNCE_MS = 350;
  var form;
  var input;
  var results;
  var debounceTimer = null;
  var activeController = null;
  var lastResults = [];
  var pageSearchInput = null;
  var pageResultsContainer = null;
  var pageDebounceTimer = null;

  document.addEventListener('DOMContentLoaded', function () {
    initNavSearch();
    initFriendlistSearch();
  });

  function initNavSearch() {
    var nav = document.querySelector('nav');
    if (!nav) {
      return;
    }

    form = nav.querySelector('form');
    if (!form) {
      return;
    }

    input = form.querySelector('input[type="search"]');
    if (!input) {
      return;
    }

    form.classList.add('nav-search-form');

    results = document.createElement('div');
    results.id = 'navSearchResults';
    results.className = 'nav-search-results';
    results.hidden = true;
    form.appendChild(results);

    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-controls', results.id);
    input.setAttribute('aria-expanded', 'false');

    input.addEventListener('input', handleInput);
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        hideResults();
        input.blur();
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (handleNavigationRequest(event)) {
          return;
        }
        triggerSearch(true, true);
      }
    });
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (handleNavigationRequest(event)) {
        return;
      }
      triggerSearch(true, true);
    });

    document.addEventListener('click', function (event) {
      if (!form.contains(event.target)) {
        hideResults();
      }
    });
  }

  function handleInput() {
    triggerSearch(false, false);
  }

  function triggerSearch(forceImmediate, allowNavigateFallback) {
    var term = input.value.trim();
    if (!term) {
      hideResults();
      lastResults = [];
      return;
    }

    showStatus('Searching...');

    clearTimeout(debounceTimer);
    if (forceImmediate) {
      fetchResults(term, allowNavigateFallback === true);
      return;
    }

    debounceTimer = window.setTimeout(function () {
      fetchResults(term, allowNavigateFallback === true);
    }, DEBOUNCE_MS);
  }

  function fetchResults(term, navigateOnFirst) {
    if (activeController) {
      activeController.abort();
    }

    activeController = new AbortController();

    fetch(SEARCH_ENDPOINT + encodeURIComponent(term), {
      method: 'GET',
      signal: activeController.signal,
      headers: {
        'Accept': 'application/json'
      }
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Search failed');
        }
        return response.json();
      })
      .then(function (data) {
        var parsed = Array.isArray(data) ? data : [];
        renderResults(parsed);
        if (navigateOnFirst && parsed.length > 0) {
          handleNavigationRequest();
        }
      })
      .catch(function (error) {
        if (error.name === 'AbortError') {
          return;
        }
        showStatus('Unable to search right now.');
        console.error(error);
      });
  }

  function renderResults(items) {
    lastResults = items.slice();
    if (!items.length) {
      showEmpty('No matching users.');
      return;
    }

    var fragment = document.createDocumentFragment();

    items.forEach(function (item) {
      fragment.appendChild(createResultItem(item));
    });

    results.innerHTML = '';
    results.appendChild(fragment);
    results.hidden = false;
    setExpanded(true);
  }

  function createResultItem(item) {
    var link = document.createElement('a');
    link.className = 'nav-search-item';
    link.href = buildProfileHref(item.user_id);
    link.title = 'View profile';

    var avatar = document.createElement('img');
    avatar.className = 'nav-search-avatar';
    avatar.src = buildAvatarPath(item.profile_pic);
    avatar.alt = '';

    var meta = document.createElement('div');
    meta.className = 'nav-search-meta';

    var name = document.createElement('div');
    name.className = 'nav-search-name';
    name.textContent = buildFullName(item.firstname, item.lastname);

    var email = document.createElement('div');
    email.className = 'nav-search-email';
    email.textContent = item.email || 'No email available';

    meta.appendChild(name);
    meta.appendChild(email);

    link.appendChild(avatar);
    link.appendChild(meta);

    return link;
  }

  function buildAvatarPath(filename) {
    if (!filename) {
      return 'uploads/profile_photos/default-profile-pic.png';
    }

    if (/^https?:/i.test(filename) || filename.startsWith('uploads/')) {
      return filename;
    }

    return 'uploads/profile_photos/' + filename;
  }

  function buildFullName(first, last) {
    var safeFirst = first ? String(first).trim() : '';
    var safeLast = last ? String(last).trim() : '';
    var combined = (safeFirst + ' ' + safeLast).trim();
    return combined || 'Unknown user';
  }

  function showStatus(message) {
    lastResults = [];
    results.hidden = false;
    setExpanded(true);
    results.innerHTML = '<div class="nav-search-status">' + escapeHtml(message) + '</div>';
  }

  function showEmpty(message) {
    lastResults = [];
    results.hidden = false;
    setExpanded(true);
    results.innerHTML = '<div class="nav-search-empty">' + escapeHtml(message) + '</div>';
  }

  function hideResults() {
    if (results) {
      results.hidden = true;
      results.innerHTML = '';
      setExpanded(false);
    }
  }

  function initFriendlistSearch() {
    pageSearchInput = document.getElementById('search');
    pageResultsContainer = document.getElementById('results');

    if (!pageSearchInput || !pageResultsContainer) {
      return;
    }

    pageSearchInput.addEventListener('input', handleFriendlistInput);
  }

  function handleFriendlistInput() {
    clearTimeout(pageDebounceTimer);
    pageDebounceTimer = window.setTimeout(function () {
      var term = pageSearchInput.value.trim();
      if (!term) {
        pageResultsContainer.innerHTML = '';
        return;
      }

      renderFriendlistStatus('Searching...');

      fetch(SEARCH_ENDPOINT + encodeURIComponent(term))
        .then(function (response) {
          if (!response.ok) {
            throw new Error('Search failed');
          }
          return response.json();
        })
        .then(function (data) {
          var parsed = Array.isArray(data) ? data : [];
          if (!parsed.length) {
            renderFriendlistStatus('No users found.');
            return;
          }

          var fragment = document.createDocumentFragment();
          parsed.forEach(function (user) {
            fragment.appendChild(createFriendCard(user));
          });

          pageResultsContainer.innerHTML = '';
          pageResultsContainer.appendChild(fragment);
        })
        .catch(function (error) {
          console.error(error);
          renderFriendlistStatus('Unable to search right now.');
        });
    }, DEBOUNCE_MS);
  }

  function renderFriendlistStatus(message) {
    if (pageResultsContainer) {
      pageResultsContainer.innerHTML = '<p class="friend-search-status">' + escapeHtml(message) + '</p>';
    }
  }

  function createFriendCard(user) {
    var card = document.createElement('div');
    card.className = 'friend-card';

    var info = document.createElement('div');
    info.className = 'friend-info';

    var avatar = document.createElement('img');
    avatar.src = buildAvatarPath(user.profile_pic);
    avatar.alt = 'avatar';

    var link = document.createElement('a');
    link.href = buildProfileHref(user.user_id);
    link.textContent = buildFullName(user.firstname, user.lastname);

    info.appendChild(avatar);
    info.appendChild(link);

    var actions = document.createElement('div');
    actions.className = 'friend-actions';

    var addBtn = document.createElement('button');
    addBtn.className = 'btn';
    addBtn.textContent = 'Add Friend';
    addBtn.addEventListener('click', function () {
      if (typeof sendFriendRequest === 'function') {
        sendFriendRequest(user.user_id, addBtn);
      } else {
        window.location.href = buildProfileHref(user.user_id);
      }
    });

    actions.appendChild(addBtn);

    card.appendChild(info);
    card.appendChild(actions);

    return card;
  }

  function handleNavigationRequest(event) {
    var link = getFirstResultLink();
    if (link) {
      if (event && (event.ctrlKey || event.metaKey)) {
        window.open(link.href, '_blank');
      } else {
        link.click();
      }
      return true;
    }
    if (lastResults.length > 0) {
      navigateToProfile(lastResults[0], event);
      return true;
    }
    return false;
  }

  function getFirstResultLink() {
    if (!results) {
      return null;
    }
    return results.querySelector('a.nav-search-item');
  }

  function navigateToProfile(user, event) {
    if (!user || typeof user.user_id === 'undefined') {
      return;
    }
    var href = buildProfileHref(user.user_id);
    if (event && (event.ctrlKey || event.metaKey)) {
      window.open(href, '_blank');
    } else {
      window.location.href = href;
    }
  }

  function buildProfileHref(userId) {
    return 'view_profile.php?id=' + encodeURIComponent(userId);
  }

  function setExpanded(state) {
    if (input) {
      input.setAttribute('aria-expanded', state ? 'true' : 'false');
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
})();
