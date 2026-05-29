'use strict';

// ============================================================================
// SECTION 0: MODULE WRAPPER
// ============================================================================
// Friend profile page logic: load posts and show that profile's connections (avatars only)
(function () {
  let profileViewIncrementSent = false;
  // ============================================================================
  // SECTION 1: PRESENCE HEARTBEAT
  // Keeps user's last_seen updated while this page is open.
  // ============================================================================
  (function startHeartbeat(){
    function ping(){ fetch('heartbeat.php', { cache: 'no-store' }).catch(()=>{}); }
    ping();
    setInterval(ping, 120000);
  })();

  // ============================================================================
  // SECTION 2: POST HIGHLIGHT FROM URL PARAMS
  // Highlights a post when ?highlight_post=<id> is present.
  // ============================================================================
  (function initPostHighlightWatcher(){
    const params = new URLSearchParams(window.location.search);
    const highlightId = params.get('highlight_post');
    if (!highlightId) {
      return;
    }

    const targetId = highlightId.trim();
    if (!targetId) {
      return;
    }

    const selectorFragment = (typeof CSS !== 'undefined' && CSS.escape)
      ? CSS.escape(targetId)
      : targetId.replace(/[^a-zA-Z0-9_-]/g, '');

    const MAX_ATTEMPTS = 24;
    const INTERVAL_MS = 400;
    let attempts = 0;
    let timer = null;

    function clearParam() {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('highlight_post');
        window.history.replaceState({}, document.title, url.pathname + (url.search ? url.search : '') + url.hash);
      } catch (_) {
        /* silent */
      }
    }

    function focusPost() {
      const postEl = document.querySelector(`.wall-posts[data-post-id="${selectorFragment}"]`);
      if (!postEl) {
        return false;
      }
      postEl.classList.add('post-highlight');
      postEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        postEl.classList.remove('post-highlight');
      }, 4000);
      clearParam();
      return true;
    }

    function tick() {
      attempts += 1;
      if (focusPost() || attempts >= MAX_ATTEMPTS) {
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
      }
    }

    function startWatcher() {
      if (timer) {
        clearInterval(timer);
      }
      timer = setInterval(tick, INTERVAL_MS);
      tick();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startWatcher, { once: true });
    } else {
      startWatcher();
    }
  })();

  // ============================================================================
  // SECTION 3: COMMENT HIGHLIGHT FROM URL PARAMS
  // Highlights a comment when ?highlight_comment=<id> is present.
  // ============================================================================
  (function initCommentHighlightWatcher(){
    const params = new URLSearchParams(window.location.search);
    const highlightCommentId = params.get('highlight_comment');
    if (!highlightCommentId) {
      return;
    }

    const targetId = highlightCommentId.trim();
    if (!targetId) {
      return;
    }

    const selectorFragment = (typeof CSS !== 'undefined' && CSS.escape)
      ? CSS.escape(targetId)
      : targetId.replace(/[^a-zA-Z0-9_-]/g, '');

    const selector = `.comment-item[data-comment-id="${selectorFragment}"]`;
    const MAX_ATTEMPTS = 40;
    const INTERVAL_MS = 400;
    let attempts = 0;
    let timer = null;

    function clearParam() {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('highlight_comment');
        window.history.replaceState({}, document.title, url.pathname + (url.search ? url.search : '') + url.hash);
      } catch (_) {
        /* silent */
      }
    }

    function focusComment() {
      const commentEl = document.querySelector(selector);
      if (!commentEl) {
        return false;
      }
      commentEl.classList.add('comment-highlight');
      const postEl = commentEl.closest('.wall-posts');
      if (postEl) {
        postEl.classList.add('post-highlight');
        postEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => postEl.classList.remove('post-highlight'), 4000);
      } else {
        commentEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setTimeout(() => commentEl.classList.remove('comment-highlight'), 4000);
      clearParam();
      return true;
    }

    function tick() {
      attempts += 1;
      if (focusComment() || attempts >= MAX_ATTEMPTS) {
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
      }
    }

    function startWatcher() {
      if (timer) {
        clearInterval(timer);
      }
      timer = setInterval(tick, INTERVAL_MS);
      tick();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startWatcher, { once: true });
    } else {
      startWatcher();
    }
  })();

  // ============================================================================
  // SECTION 4: UTILITIES
  // Small helpers shared across features.
  // ============================================================================
  /**
   * Normalize image path coming from backend to a browser-usable path.
   * @param {string} imageValue
   * @returns {string}
   */
  function normalizePostImagePath(imageValue) {
    if (!imageValue) return '';
    if (/^https?:\/\//i.test(imageValue)) return imageValue;
    return imageValue.startsWith('uploads/') ? imageValue : `uploads/post-image/${imageValue}`;
  }

  function normalizePostVideoPath(videoValue) {
    if (!videoValue) return '';
    if (/^https?:\/\//i.test(videoValue)) return videoValue;
    return videoValue.startsWith('uploads/') ? videoValue : `uploads/post-video/${videoValue}`;
  }

  /**
   * Minimal, compact timestamp formatter for post headers (mirrors dashboard)
   * @param {string|number|Date} value
   * @returns {string}
   */
  function formatTimestampMinimal(value) {
    if (!value) return '';
    const date = (value instanceof Date) ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const now = Date.now();
    const diffMs = now - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const dateShort = (function(){
      try { return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
      catch(_) { return date.toLocaleDateString(); }
    })();
    const timeShort = (function(){
      try { return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }
      catch(_) { return date.toTimeString().split(' ')[0].slice(0,5); }
    })();

    if (diffSec < 60) return `Just now`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m · ${dateShort}`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `${diffH}h · ${dateShort}`;
    const diffD = Math.floor(diffH / 24);
    if (diffD < 7) return `${diffD}d · ${dateShort}`;
    return `${timeShort} · ${dateShort}`;
  }

  function incrementProfileViewCount(profileUserId) {
    if (profileViewIncrementSent) return;
    const currentUserId = Number(window.CURRENT_USER_ID || 0);
    if (!profileUserId || !currentUserId || profileUserId === currentUserId) {
      return;
    }

    profileViewIncrementSent = true;
    const body = 'profile_user_id=' + encodeURIComponent(profileUserId);

    fetch('logic/increment_profile_view.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body,
      credentials: 'same-origin'
    }).catch(() => {});
  }

  // ============================================================================
  // SECTION 5: CONNECTIONS PANEL
  // Load and render the viewed profile's friends (avatars).
  // ============================================================================
  /**
   * Load connections for the given profile user ID and render into #friendsConnections.
   * @param {number} profileUserId
   */
  function loadConnectionsForProfile(profileUserId) {
    const listEl = document.getElementById('friendsConnections');
    if (!listEl) return;

    listEl.innerHTML = '<p class="connections-loading">Loading...</p>';

    // Ask backend for the friends of the viewed profile user
    const url = 'friendlist.php?action=friends&user_id=' + encodeURIComponent(profileUserId);
    fetch(url, { credentials: 'same-origin' })
      .then(res => {
        if (!res.ok) throw new Error('Failed to load connections');
        return res.json();
      })
      .then(friends => {
        listEl.innerHTML = '';
        if (!Array.isArray(friends) || friends.length === 0) {
          listEl.innerHTML = '<p class="connections-empty">No friends yet.</p>';
          const seeMoreBtn = document.getElementById('friendsSeeMore');
          if (seeMoreBtn) {
            seeMoreBtn.style.display = 'none';
            seeMoreBtn.onclick = null;
          }
          return;
        }

        const seeMoreBtn = document.getElementById('friendsSeeMore');
        if (seeMoreBtn) {
          seeMoreBtn.style.display = friends.length > 6 ? 'block' : 'none';
          seeMoreBtn.type = 'button';
          seeMoreBtn.onclick = () => { window.location.href = 'friendlist.php'; };
        }

        friends.forEach(friend => {
          const profilePic = friend.profile_pic ? `uploads/profile_photos/${friend.profile_pic}` : 'uploads/profile_photos/default-profile-pic.png';
          const displayName = `${friend.firstname || ''} ${friend.lastname || ''}`.trim() || 'Friend';
          const friendId = friend.user_id;
          if (!friendId) return;
          const link = document.createElement('a');
          link.href = `friend_profile.php?id=${encodeURIComponent(friendId)}`;
          link.className = 'friend-connection';
          link.title = displayName;
          if (typeof friend.is_online !== 'undefined') {
            link.dataset.online = String(Number(!!friend.is_online));
          }

          const img = document.createElement('img');
          img.src = profilePic;
          img.alt = displayName;
          img.className = 'friend-connection-img';

          link.appendChild(img);
          listEl.appendChild(link);
        });
      })
      .catch(() => {
        listEl.innerHTML = '<p class="connections-error">Unable to load connections.</p>';
      });
  }

  // ============================================================================
  // SECTION 6: POSTS LIST
  // Fetch and render posts for the viewed friend profile.
  // ============================================================================
  /**
   * Load posts for a friend profile and render into the provided container.
   * @param {number} friendId
   * @param {HTMLElement} container
   */
  function loadPosts(friendId, container) {
    fetch('logic/get_posts.php?user_id=' + encodeURIComponent(friendId))
      .then(res => res.json())
      .then(data => {
        if (!data || !data.success) {
          container.innerHTML = '<div style="color:red">Failed to load posts.</div>';
          return;
        }
        const posts = Array.isArray(data.posts) ? data.posts : [];
        if (!posts.length) {
          container.innerHTML = '<div style="color:#666; padding:16px">No posts yet.</div>';
          return;
        }
        container.innerHTML = '';
        posts.forEach(post => {
          const authorId = (post && typeof post.author_id !== 'undefined' && post.author_id !== null) ? post.author_id : post.user_id;
          const profileUrl = authorId ? `view_profile.php?id=${encodeURIComponent(authorId)}` : '#';
          const imageSrc = normalizePostImagePath(post.image);
          const videoSrc = normalizePostVideoPath(post.video_path || post.video);
          const imageMarkup = imageSrc ? `<div class=\"post-image-wrapper\"><img src=\"${imageSrc}\" alt=\"Post image\" class=\"post-image\" onerror=\"this.style.display='none'\" /></div>` : '';
          const videoMarkup = videoSrc ? `<div class=\"post-video-wrapper\"><video src=\"${videoSrc}\" controls preload=\"metadata\" playsinline></video></div>` : '';
          const hasContent = !!(post.content && String(post.content).trim());
          const contentMarkup = `<div class="post-content${hasContent ? '' : ' post-content-empty'}">${hasContent ? post.content : ''}</div>`;
          const likesCount = Number(post.likes_count || 0);
          const commentsCount = Number(post.comments_count || 0);
          const liked = !!post.liked;
          const currentUserId = Number(window.CURRENT_USER_ID || 0);
          const canDelete = currentUserId && (currentUserId === Number(post.user_id));
          
          // Build post actions menu (can always report, but only own posts can be deleted)
          const actionsMenu = `
            <div class="post-actions-container">
              <button class="post-menu-button" title="More options">⋮</button>
              <div class="post-actions-menu">
                ${canDelete ? '<button type="button" class="post-action-item delete" title="Delete post">Delete</button>' : ''}
                <button type="button" class="post-action-item report" title="Report post">Report</button>
              </div>
            </div>
          `;
          
          const html = `
            <div class="wall-posts" data-post-id="${post.post_id}" data-user-id="${post.user_id}">
              <div class="post-profile-icon">
                <a href="${profileUrl}" title="View profile">
                  <img src="${post.profile_pic}" />
                </a>
              </div>
              <div class="post-user-name"><a href="${profileUrl}" title="View profile">${post.user_name}</a></div>
              <div class="post-timestamp">${formatTimestampMinimal(post.created_at)}</div>
              ${actionsMenu}
              ${contentMarkup}
              ${imageMarkup}
              ${videoMarkup}
              <button class="post-react-button" aria-pressed="${liked}">${liked ? 'Unlike' : 'Like'}</button>
              <div class="post-comment-row">
                <textarea class="post-comment-textarea" placeholder="Write a comment..."></textarea>
                <button type="button" class="post-comment-submit">Post</button>
              </div>
              <button class="likes-comment-count">${likesCount} likes, ${commentsCount} comments</button>
              <div class="comments-section is-empty"></div>
            </div>`;
          container.insertAdjacentHTML('beforeend', html);
        });
        // After posts are inserted, load comments for each
        initCommentsLoading();
      })
      .catch(() => {
        container.innerHTML = '<div style="color:red">Failed to load posts.</div>';
      });
  }

  // ============================================================================
  // SECTION 7: PAGE INIT & COMPOSER (DOMContentLoaded)
  // Wires up image previews, posting to friend's wall, and quick-submit UX.
  // ============================================================================
  document.addEventListener('DOMContentLoaded', function () {
    const postsContainer = document.querySelector('.posts-section');
    const postBtn = document.querySelector('.post-button');
    const postTextarea = document.querySelector('.post-input-textarea');
    const postImageInput = document.getElementById('upload-101');
    const postUploadLabel = document.querySelector('.upload-btn');
    const postImagePreview = document.getElementById('postImagePreview');
    const postImagePreviewImg = document.getElementById('postImagePreviewImg');
    const postImagePreviewRemove = document.getElementById('postImagePreviewRemove');
    let postPreviewObjectUrls = [];

    if (postImageInput) {
      try { postImageInput.multiple = false; } catch(_e) {}
    }

    function ensurePreviewContainers() {
      if (!postImagePreview) return null;
      let strip = postImagePreview.querySelector('.post-images-strip');
      if (!strip) {
        postImagePreview.innerHTML = '';
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'post-image-remove';
        removeBtn.id = 'postImagePreviewRemove';
        removeBtn.textContent = 'x';

        strip = document.createElement('div');
        strip.className = 'post-images-strip';
        const count = document.createElement('div');
        count.className = 'image-count-label';
        count.id = 'postImageCountLabel';
        strip.appendChild(count);
        strip.appendChild(removeBtn);
        postImagePreview.appendChild(strip);

        removeBtn.addEventListener('click', () => {
          if (postImageInput) postImageInput.value = '';
          if (postUploadLabel) postUploadLabel.textContent = 'Upload';
          clearPostPreview();
        });
      }
      return strip;
    }

    function clearPostPreview() {
      if (postPreviewObjectUrls && postPreviewObjectUrls.length) {
        postPreviewObjectUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch(_){} });
      }
      postPreviewObjectUrls = [];
      const strip = ensurePreviewContainers();
      if (strip) {
        const count = strip.querySelector('.image-count-label');
        strip.querySelectorAll('.thumb-wrapper').forEach(el => el.remove());
        if (count) count.textContent = '';
        postImagePreview.hidden = true;
        strip.classList.remove('visible');
      }
      if (postUploadLabel) {
        postUploadLabel.textContent = 'Upload';
      }
    }

    function showPostPreview(file) {
      if (!file || !postImagePreview) return;
      const strip = ensurePreviewContainers();
      if (!strip) return;
      strip.querySelectorAll('.thumb-wrapper').forEach(el => el.remove());
      if (postPreviewObjectUrls.length) {
        postPreviewObjectUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch(_){} });
        postPreviewObjectUrls = [];
      }

      const isImage = file.type && file.type.startsWith('image/');
      const isVideo = file.type && file.type.startsWith('video/');
      if (!isImage && !isVideo) return;

      const url = URL.createObjectURL(file);
      postPreviewObjectUrls.push(url);
      const wrap = document.createElement('div');
      wrap.className = 'thumb-wrapper';

      if (isImage) {
        const img = document.createElement('img');
        img.src = url;
        img.alt = file.name;
        wrap.appendChild(img);
      } else {
        const video = document.createElement('video');
        video.src = url;
        video.controls = true;
        video.muted = true;
        video.preload = 'metadata';
        video.className = 'post-video-preview';
        wrap.appendChild(video);
      }

      const marker = strip.querySelector('.image-count-label');
      strip.insertBefore(wrap, marker);
      if (marker) {
        marker.textContent = isVideo ? '1 video selected' : '1 image selected';
      }
      postImagePreview.hidden = false;
      strip.classList.add('visible');
    }

    if (postImageInput) {
      postImageInput.addEventListener('change', () => {
        const files = postImageInput.files ? Array.from(postImageInput.files) : [];
        const file = files.length ? files[0] : null;
        if (!file) {
          clearPostPreview();
          return;
        }

        const isImage = file.type && file.type.startsWith('image/');
        const isVideo = file.type && file.type.startsWith('video/');
        if (!isImage && !isVideo) {
          alert('Please choose an image or video file.');
          postImageInput.value = '';
          clearPostPreview();
          return;
        }

        if (postUploadLabel) {
          postUploadLabel.textContent = isVideo ? 'Change Video' : 'Change Image';
        }
        showPostPreview(file);
      });
    }

    const friendId = (typeof window.FRIEND_PROFILE_ID !== 'undefined') ? Number(window.FRIEND_PROFILE_ID) : 0;
    incrementProfileViewCount(friendId);

    // Always try to load the connections panel for the profile being viewed
    if (friendId) loadConnectionsForProfile(friendId);

    if (!friendId || !postsContainer) return;

    // initial load of posts
    loadPosts(friendId, postsContainer);

    // allow posting to friend's wall (if composer exists on page)
    if (postBtn && postTextarea) {
      postBtn.addEventListener('click', function () {
        const text = postTextarea.value.trim();
        const fileSelected = postImageInput && postImageInput.files && postImageInput.files[0];
        const hasMedia = !!fileSelected;
        const isImage = hasMedia && fileSelected.type && fileSelected.type.startsWith('image/');
        const isVideo = hasMedia && fileSelected.type && fileSelected.type.startsWith('video/');

        if (!text && !hasMedia) {
          alert('Please add a message or choose an image or video.');
          return;
        }

        if (hasMedia && !isImage && !isVideo) {
          alert('Unsupported file type.');
          return;
        }

        const formData = new FormData();
        formData.append('target_user_id', String(friendId));
        formData.append('content', text);
        if (fileSelected) formData.append(isVideo ? 'video' : 'image', fileSelected);

        fetch('UserCredentials/post_on_wall.php', {
          method: 'POST',
          body: formData
        })
        .then(async res => {
          let data;
          try { data = await res.json(); } catch { throw new Error('Invalid JSON'); }
          if (!res.ok || !data.success) {
            throw new Error(data?.message || 'Failed to post');
          }
          return data;
        })
        .then(() => {
          postTextarea.value = '';
          if (postImageInput) postImageInput.value = '';
          if (postUploadLabel) postUploadLabel.textContent = 'Upload';
          clearPostPreview();
          loadPosts(friendId, postsContainer);
        })
        .catch(err => {
          alert('Could not post on wall: ' + err.message);
        });
      });
    }

    // Allow pressing Enter (without Shift) in the main composer to submit a post on friend's wall
    if (postTextarea) {
      postTextarea.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          if (postBtn && !postBtn.disabled) postBtn.click();
        }
      });
    }

    // Allow pressing Enter (without Shift) in comment textareas to submit the comment
    document.addEventListener('keydown', function (e) {
      const target = e.target;
      if (!target || !target.classList) return;
      if (target.classList.contains('post-comment-textarea')) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          const row = target.closest('.post-comment-row');
          const btn = row ? row.querySelector('.post-comment-submit') : null;
          if (btn && !btn.disabled) btn.click();
        }
      }
    });
  });

  // ============================================================================
  // SECTION 8: COMMENTS HELPERS (mirror of dashboard.js)
  // Render and initial loading for comments per post.
  // ============================================================================
  /**
   * Render a single comment element inside a post.
   * @param {HTMLElement} postEl
   * @param {Object} comment
   * @param {{ position?: InsertPosition }} [options]
   */
  function renderCommentInto(postEl, comment, options) {
    const position = (options && options.position) || 'beforeend';
    const commentsSection = postEl.querySelector('.comments-section');
    if (!commentsSection) return;
    const timestamp = comment.created_at ? formatTimestampMinimal(comment.created_at) : '';
    // Show delete if current user is the author OR the wall owner
    const currentId = Number(window.CURRENT_USER_ID || 0);
    const wallOwnerId = Number(postEl.getAttribute('data-user-id')) || 0;
    const canDelete = currentId && (currentId === Number(comment.user_id) || currentId === wallOwnerId);
    const html = `
      <div class="comment-item" data-comment-id="${comment.comment_id}">
        <div class="comment-user-icon">
          <img src="${comment.profile_pic}" />
        </div>
        <div class="comment-content">
          ${canDelete ? '<button type="button" class="comment-delete-btn" aria-label="Delete comment">×</button>' : ''}
          <div class="comment-user-name">${comment.user_name || 'User'}</div>
          <p class="comment-content-text"></p>
          <div class="comment-timestamp">${timestamp}</div>
        </div>
      </div>`;
    commentsSection.insertAdjacentHTML(position, html);
    const insertedItem = commentsSection.querySelector(
      position === 'afterbegin' ? '.comment-item:first-child' : '.comment-item:last-child'
    );
    const textEl = insertedItem ? insertedItem.querySelector('.comment-content-text') : null;
    if (textEl) textEl.textContent = comment.comment_text || '';
    commentsSection.classList.remove('is-empty');
    commentsSection.scrollTop = 0;
  }

  /**
   * Fetch comments for a post and render them.
   * @param {HTMLElement} postEl
   */
  function fetchAndRenderComments(postEl) {
    const postId = postEl.getAttribute('data-post-id');
    if (!postId) return;
    if (postEl.dataset.commentsLoaded === '1') return;
    fetch('logic/get_comments.php?post_id=' + encodeURIComponent(postId))
      .then(res => res.json())
      .then(data => {
        if (!data || !data.success) return;
        const list = Array.isArray(data.comments) ? data.comments : [];
        // Ensure newest-first order at the top by sorting descending by created_at
        const ts = (v) => {
          const t = new Date(v).getTime();
          return Number.isFinite(t) ? t : 0;
        };
        try { list.sort((a, b) => ts(b?.created_at) - ts(a?.created_at)); } catch(_) {}
        // Insert newest comments at the top by iterating in reverse when using 'afterbegin'
        // Since 'afterbegin' prepends, we iterate backwards to maintain newest-first order
        for (let i = list.length - 1; i >= 0; i--) {
          renderCommentInto(postEl, list[i], { position: 'afterbegin' });
        }
        const counterBtn = postEl.querySelector('.likes-comment-count');
        if (counterBtn) {
          const match = counterBtn.textContent.match(/(\d+)\s*likes?,\s*(\d+)\s*comments?/i);
          const likes = match ? parseInt(match[1], 10) : 0;
          counterBtn.textContent = `${likes} likes, ${list.length} comments`;
        }
        postEl.dataset.commentsLoaded = '1';
        // Apply collapsing controls to keep the thread compact
        setupCommentsCollapsing(postEl);
      })
      .catch(() => {});
  }

  /** Initialize comments loading for all posts on the page. */
  function initCommentsLoading() {
    const posts = document.querySelectorAll('.wall-posts');
    posts.forEach(postEl => fetchAndRenderComments(postEl));
  }

  // ============================================================================
  // SECTION 8.1: SEE MORE/LESS COMMENTS (COLLAPSING)
  // Keeps only the most recent N comments visible with expand/collapse controls.
  // ============================================================================
  const DEFAULT_VISIBLE_COMMENTS = 3;
  const SEE_MORE_CHUNK = 5;

  /**
   * Attach collapsing controls to a post's comments section.
   * Shows only the last N comments, with See more / See less toggles.
   * @param {HTMLElement} postEl
   */
  function setupCommentsCollapsing(postEl) {
    const section = postEl.querySelector('.comments-section');
    if (!section) return;
    const items = Array.from(section.querySelectorAll('.comment-item'));
    const total = items.length;

    // Remove any previous collapsing state
    const existingMore = section.querySelector('.see-more-comments-btn');
    if (existingMore) existingMore.remove();
    const existingLess = section.querySelector('.see-less-comments-btn');
    if (existingLess) existingLess.remove();
    items.forEach(it => { it.style.removeProperty('display'); it.classList.remove('is-hidden'); });

    if (total <= DEFAULT_VISIBLE_COMMENTS) {
      return; // nothing to collapse
    }

    // Track how many are visible
    const visibleTarget = Math.max(
      DEFAULT_VISIBLE_COMMENTS,
      Number(section.dataset.visibleCount || 0) || DEFAULT_VISIBLE_COMMENTS
    );
    section.dataset.visibleCount = String(Math.min(visibleTarget, total));

    // Hide all except the first N (assumes newest-first at top)
    let visibleCount = Math.max(DEFAULT_VISIBLE_COMMENTS, Number(section.dataset.visibleCount || 0) || DEFAULT_VISIBLE_COMMENTS);
    visibleCount = Math.min(visibleCount, total);
    items.forEach((it, idx) => {
      if (idx >= visibleCount) {
        it.style.display = 'none';
        it.classList.add('is-hidden');
      }
    });

    // Add See More button
    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'see-more-comments-btn';
    moreBtn.textContent = `See more comments (${Math.max(0, total - visibleCount)})`;

    // Add See Less button (initially hidden; shown after expansion)
    const lessBtn = document.createElement('button');
    lessBtn.type = 'button';
    lessBtn.className = 'see-less-comments-btn';
    lessBtn.style.display = 'none';
    lessBtn.textContent = 'See less comments';

    function applyVisibility(newVisible) {
      const nextVisible = Math.min(total, Math.max(DEFAULT_VISIBLE_COMMENTS, newVisible));
      section.dataset.visibleCount = String(nextVisible);
      const hiddenCount = Math.max(0, total - nextVisible);
      items.forEach((it, idx) => {
        const show = idx < nextVisible;
        it.style.display = show ? '' : 'none';
        it.classList.toggle('is-hidden', !show);
      });
      // Toggle buttons: show ONLY ONE at a time
      const anyHidden = hiddenCount > 0;
      if (anyHidden) {
        moreBtn.style.display = '';
        moreBtn.textContent = `See more comments (${hiddenCount})`;
        lessBtn.style.display = 'none';
      } else {
        moreBtn.style.display = 'none';
        lessBtn.style.display = '';
      }
    }

    moreBtn.addEventListener('click', () => {
      const currentVisible = Number(section.dataset.visibleCount || 0) || DEFAULT_VISIBLE_COMMENTS;
      applyVisibility(currentVisible + SEE_MORE_CHUNK);
    });

    lessBtn.addEventListener('click', () => {
      applyVisibility(DEFAULT_VISIBLE_COMMENTS);
    });

    section.appendChild(moreBtn);
    section.appendChild(lessBtn);
    // Ensure initial button states are correct
    applyVisibility(Number(section.dataset.visibleCount || 0) || DEFAULT_VISIBLE_COMMENTS);
  }

  // ============================================================================
  // SECTION 9: COMMENT ADD
  // Post a new comment via delegated click handler.
  // ============================================================================
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.post-comment-submit');
    if (!btn) return;
    const postEl = btn.closest('.wall-posts');
    if (!postEl) return;
    const textarea = postEl.querySelector('.post-comment-textarea');
    const text = (textarea?.value || '').trim();
    if (!text) return;
    const postId = postEl.getAttribute('data-post-id');
    if (!postId) return;
    btn.disabled = true;
    const formData = new FormData();
    formData.append('post_id', postId);
    formData.append('comment_text', text);
    fetch('UserCredentials/comment_add.php', { method: 'POST', body: formData })
      .then(async res => { let data; try { data = await res.json(); } catch { throw new Error('Invalid JSON'); }
                           if (!res.ok || !data.success) throw new Error(data?.message || 'Failed to add comment');
                           return data.comment; })
      .then(comment => {
        // Always allow deleting your own just-posted comment
        comment.user_id = comment.user_id || window.CURRENT_USER_ID;
        // Ensure the newly added comment shows the compact timestamp
        comment.created_at = comment.created_at || new Date().toISOString();
        renderCommentInto(postEl, comment, { position: 'afterbegin' });
        const counterBtn = postEl.querySelector('.likes-comment-count');
        if (counterBtn) {
          const match = counterBtn.textContent.match(/(\d+)\s*likes?,\s*(\d+)\s*comments?/i);
          const likes = match ? parseInt(match[1], 10) : 0;
          const comments = match ? parseInt(match[2], 10) + 1 : 1;
          counterBtn.textContent = `${likes} likes, ${comments} comments`;
        }
        if (textarea) textarea.value = '';
        // Re-apply collapsing to keep last N visible
        setupCommentsCollapsing(postEl);
      })
      .catch(err => { alert('Comment failed: ' + err.message); })
      .finally(() => { btn.disabled = false; });
  });

  // ============================================================================
  // SECTION 10: COMMENT DELETE
  // Remove a comment via delegated click handler.
  // ============================================================================
  document.addEventListener('click', (e) => {
    const delBtn = e.target.closest('.comment-delete-btn');
    if (!delBtn) return;
    const commentItem = delBtn.closest('.comment-item');
    const postEl = delBtn.closest('.wall-posts');
    if (!commentItem || !postEl) return;
    const commentId = commentItem.getAttribute('data-comment-id');
    if (!commentId) { commentItem.remove(); return; }
    delBtn.disabled = true;
    fetch('UserCredentials/comment_delete.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'comment_id=' + encodeURIComponent(commentId)
    })
    .then(async res => { let data; try { data = await res.json(); } catch { throw new Error('Invalid JSON'); }
                         if (!res.ok || !data.success) throw new Error(data?.message || 'Delete failed'); return true; })
    .then(() => {
      commentItem.remove();
      const commentsSection = postEl.querySelector('.comments-section');
      if (commentsSection) {
        const remaining = commentsSection.querySelectorAll('.comment-item').length;
        if (remaining === 0) { commentsSection.textContent=''; commentsSection.classList.add('is-empty'); }
      }
      const counterBtn = postEl.querySelector('.likes-comment-count');
      if (counterBtn) {
        const match = counterBtn.textContent.match(/(\d+)\s*likes?,\s*(\d+)\s*comments?/i);
        const likes = match ? parseInt(match[1], 10) : 0;
        const comments = Math.max(0, (match ? parseInt(match[2], 10) : 1) - 1);
        counterBtn.textContent = `${likes} likes, ${comments} comments`;
      }
      // Re-apply collapsing to adjust visibility and buttons
      setupCommentsCollapsing(postEl);
    })
    .catch(err => { alert('Could not delete comment: ' + err.message); })
    .finally(() => { delBtn.disabled = false; });
  });

  // ============================================================================
  // SECTION 10.3: POST ACTIONS DROPDOWN MENU & HANDLERS
  // ============================================================================

  // Handle post menu button click - toggle dropdown
  document.addEventListener('click', function (e) {
    const menuBtn = e.target.closest('.post-menu-button');
    if (menuBtn) {
      const container = menuBtn.closest('.post-actions-container');
      const menu = container.querySelector('.post-actions-menu');
      // Close other open menus
      document.querySelectorAll('.post-actions-menu.visible').forEach(m => {
        if (m !== menu) m.classList.remove('visible');
      });
      // Toggle current menu
      menu.classList.toggle('visible');
      e.stopPropagation();
      return;
    }
    // Close menu when clicking elsewhere
    if (!e.target.closest('.post-actions-container')) {
      document.querySelectorAll('.post-actions-menu.visible').forEach(m => {
        m.classList.remove('visible');
      });
    }
  });

  // Handle delete post action
  document.addEventListener('click', function (e) {
    if (e.target.classList.contains('post-action-item') && e.target.classList.contains('delete')) {
      const postEl = e.target.closest('.wall-posts');
      const postId = postEl?.getAttribute('data-post-id');
      if (!postId) return;

      fetch('delete_post.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `post_id=${encodeURIComponent(postId)}`
      })
      .then(async res => {
        let data;
        try { data = await res.json(); } catch { throw new Error('Invalid JSON'); }
        if (!res.ok || !data.success) {
          throw new Error(data?.message || 'Delete failed');
        }
        return data;
      })
      .then(() => {
        postEl.remove();
      })
      .catch(err => {
        alert('Could not delete post: ' + err.message);
      });
      e.stopPropagation();
    }
  });

  // Handle report post action
  document.addEventListener('click', (e) => {
    const reportAction = e.target.closest('.post-action-item.report');
    if (!reportAction) return;
    
    const postEl = reportAction.closest('.wall-posts');
    const postId = postEl?.getAttribute('data-post-id');
    if (!postId) return;

    const modal = document.getElementById('reportModal');
    if (modal) {
      modal.dataset.postId = postId;
      modal.classList.add('visible');
      // Close dropdown menu
      const menu = reportAction.closest('.post-actions-menu');
      if (menu) menu.classList.remove('visible');
    }
    e.stopPropagation();
  });

  // ============================================================================
  // SECTION 10.5: COMMENT COUNT TOGGLE
  // Toggle comments section visibility when clicking like/comment count.
  // ============================================================================
  
  document.addEventListener('click', (e) => {
    const countBtn = e.target.closest('.likes-comment-count');
    if (!countBtn) return;
    const postEl = countBtn.closest('.wall-posts');
    if (!postEl) return;
    const commentsSection = postEl.querySelector('.comments-section');
    if (!commentsSection) return;
    
    // Toggle visibility
    const isHidden = commentsSection.style.display === 'none';
    commentsSection.style.display = isHidden ? '' : 'none';
    
    // Optional: add visual feedback to the button
    countBtn.classList.toggle('comments-collapsed', isHidden);
  });

  // ============================================================================
  // SECTION 11: LIKE/UNLIKE TOGGLE
  // Persist like state and update counters.
  // ============================================================================

  document.addEventListener('click', (e) => {
    const likeBtn = e.target.closest('.post-react-button');
    if (!likeBtn) return;
    const postEl = likeBtn.closest('.wall-posts');
    if (!postEl) return;
    const postId = postEl.getAttribute('data-post-id');
    if (!postId) return;
    likeBtn.disabled = true;
    fetch('UserCredentials/like_toggle.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'post_id=' + encodeURIComponent(postId)
    })
    .then(async res => { let data; try { data = await res.json(); } catch { throw new Error('Invalid JSON'); }
                         if (!res.ok || !data.success) throw new Error(data?.message || 'Toggle failed');
                         return data; })
    .then(data => {
      const counterBtn = postEl.querySelector('.likes-comment-count');
      if (counterBtn) {
        const match = counterBtn.textContent.match(/(\d+)\s*likes?,\s*(\d+)\s*comments?/i);
        const comments = match ? parseInt(match[2], 10) : 0;
        counterBtn.textContent = `${data.likes_count} likes, ${comments} comments`;
      }
      likeBtn.textContent = data.liked ? 'Unlike' : 'Like';
      likeBtn.setAttribute('aria-pressed', String(data.liked));
      likeBtn.classList.toggle('active', data.liked);
    })
    .catch(err => { alert('Like failed: ' + err.message); })
    .finally(() => { likeBtn.disabled = false; });
  });

  // ============================================================================
  // SECTION 12: ROBUST NAVIGATION
  // Ensure clicks on profile links navigate properly.
  // ============================================================================
  document.addEventListener('click', function(e){
    const linkEl = e.target.closest('.post-profile-icon a, .post-user-name a');
    if (linkEl) {
      window.location.href = linkEl.getAttribute('href');
    }
  });
  
  // ============================================================================
  // SECTION 13: FULLSCREEN IMAGE LIGHTBOX
  // Open images fullscreen; reuse dashboard overlay if present.
  // ============================================================================
  document.addEventListener('click', (e) => {
    const imgEl = e.target.closest('.post-image-wrapper img.post-image');
    if (imgEl && imgEl.src) {
      // Reuse dashboard's overlay if it exists; otherwise create here
      let overlay = document.getElementById('fsLightbox');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'fsLightbox';
        overlay.className = 'fs-lightbox-overlay';
        overlay.innerHTML = `
          <div class="fs-lightbox-content">
            <img id="fsLightboxImg" alt="Full image" />
            <button id="fsLightboxClose" class="fs-lightbox-close" aria-label="Close">×</button>
          </div>`;
        document.body.appendChild(overlay);
        overlay.addEventListener('click', (ev) => {
          if (ev.target === overlay || ev.target.id === 'fsLightboxClose') {
            overlay.classList.remove('visible');
            const img = document.getElementById('fsLightboxImg');
            if (img) img.removeAttribute('src');
          }
        });
      }
      const img = document.getElementById('fsLightboxImg');
      if (img) img.src = imgEl.src;
      overlay.classList.add('visible');
    }
  });
})();
