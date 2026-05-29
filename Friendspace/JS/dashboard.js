// ============================================================================
// SECTION 1: PROFILE & COVER PHOTO UPLOADS - FINAL CHANGE
// ============================================================================

(function initProfileUpload(){ // eto yung function na in-charge of uploading profile picture with instant preview and sending the image sa server
  const inputEl = document.getElementById('imageUpload');  //kunin niya yung file input tsaka
  const imgEl = document.getElementById('profilePhoto');   //img preview element
  if (!inputEl || !imgEl) return; // if wala gaexist ang both elements, stop running the function

  inputEl.addEventListener('change', (event) => { //listen for when user chooses a file
    if (event.target.files && event.target.files[0]) { // check niya if a file was selected
      const file = event.target.files[0];
      const reader = new FileReader(); //allows reviewing the image before upload

      
      reader.onload = (e) => { // kapag naread na ang file, set it as a preview image
        imgEl.src = e.target.result; // display image preview
        showApplyButton(); // show apply button
      };

      reader.readAsDataURL(file); // start reading the selected file as a Base64 string

     // prepare file to be uploaded sa PHP server
      const formData = new FormData();
      formData.append('profile_photo', file);

     // upload using Fetch API
      fetch('UserCredentials/upload_profile_pic.php', {
        method: 'POST',
        body: formData
      })
 
     // check if server responded properly
      .then(res => {
        if (!res.ok) throw new Error('Server error: ' + res.status);
        return res.text();
      })

      // tries to convert server response to JSON
      .then(text => {
        try {
          const data = JSON.parse(text);

          // if PHP returns sucess true
          if (data.success) {
            console.log('Profile upload successful');
          } else {
            alert('Profile upload issue: ' + (data.message || 'Unknown error'));
            hideApplyButton();
          }
        } catch (e) {

          // If JSON parsing fails, log error but assume upload succeeded
          console.error('Invalid JSON response for profile upload:', text);
          console.log('Profile upload likely succeeded despite JSON error');
        }
      })
      .catch(err => {
        console.error('Profile upload failed:', err);
        alert('Profile upload failed. Please try again.');
        hideApplyButton();
      });
    }
  });
})();


// Handle cover photo upload with validation and server persistence
(function initCoverUpload(){ // eto yung function na in-charge of uploading cover picture with instant preview and sending the image sa server
  const coverInput = document.getElementById('coverUpload');
  const coverImg = document.getElementById('coverPhoto');
  if (!coverInput || !coverImg) return; // if wala gaexist ang both elements, stop running the function

  coverInput.addEventListener('change', (event) => { //listen for when user chooses a file
    if (event.target.files && event.target.files[0]) { // check niya if a file was selected
      const file = event.target.files[0];
      const reader = new FileReader(); //allows reviewing the image before upload

      reader.onload = (e) => { // kapag naread na ang file, set it as a preview image
        coverImg.src = e.target.result; // display image preview
        showCoverApplyButton(); // show apply button
      };

      reader.readAsDataURL(file); // start reading the selected file as a Base64 string

     // prepare file to be uploaded sa PHP server
      const formData = new FormData();
      formData.append('cover_photo', file);

     // upload using Fetch API
      fetch('UserCredentials/upload_cover_photo.php', {
        method: 'POST',
        body: formData
      })

     // check if server responded properly
      .then(res => {
        if (!res.ok) throw new Error('Server error: ' + res.status);
        return res.text();
      })

      // tries to convert server response to JSON
      .then(text => {
        try {
          const data = JSON.parse(text);

          // if PHP returns sucess true
          if (data.success) {
            console.log('Cover upload successful');
          } else {
            alert('Cover upload issue: ' + (data.message || 'Unknown error'));
            hideCoverApplyButton();
          }
        } catch (e) {

          // If JSON parsing fails, log error but assume upload succeeded
          console.error('Invalid JSON response for cover upload:', text);
          console.log('Cover upload likely succeeded despite JSON error');
        }
      })
      .catch(err => {
        console.error('Cover upload failed:', err);
        alert('Cover upload failed. Please try again.');
        hideCoverApplyButton();
      });
    }
  });
})();

// ============================================================================
// SECTION 2: USER PRESENCE & HEARTBEAT
// ============================================================================

// sends signals to the server so the system knows you're online
(function startHeartbeat(){ // immediately invoked function expression; this runs immediately when the page loads
  function ping(){
    fetch('heartbeat.php', { cache: 'no-store' }).catch(()=>{});
  }
  ping(); // initial ping
  setInterval(ping, 120000); // ping every 2 minutes
})();


// ============================================================================
// SECTION 3: POST & COMMENT HIGHLIGHTING FROM URL PARAMS
// ============================================================================

// scroll to and highlight a specific post when URL has highlight_post parameter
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
      /* no-op */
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

// Scroll to and highlight a specific comment when URL has highlight_comment parameter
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
    // ensure hidden comments are revealed for this post
    try {
      const postEl = commentEl.closest('.wall-posts');
      const section = postEl ? postEl.querySelector('.comments-section') : null;
      if (section) {
        const hidden = section.querySelectorAll('.comment-item.is-hidden');
        if (hidden && hidden.length) {
          hidden.forEach(el => { el.style.removeProperty('display'); el.classList.remove('is-hidden'); });
          const btnMore = section.querySelector('.see-more-comments-btn');
          if (btnMore) btnMore.remove();
          const btnLess = section.querySelector('.see-less-comments-btn');
          if (btnLess) btnLess.remove();
          section.dataset.visibleCount = String(section.querySelectorAll('.comment-item').length);
        }
      }
    } catch(_) { /* no-op */ }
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
// SECTION 5: POST CREATION & IMAGE PREVIEW
// ============================================================================

const postBtn      = document.querySelector('.post-button');
const postTextarea = document.querySelector('.post-input-textarea');
const postImageInput = document.getElementById('upload-101');
const postsContainer = document.querySelector('.posts-section');
const postUploadLabel = document.querySelector('.upload-btn');
const postImagePreview = document.getElementById('postImagePreview');
const postImagePreviewImg = document.getElementById('postImagePreviewImg');
const postImagePreviewRemove = document.getElementById('postImagePreviewRemove');
let postPreviewObjectUrls = [];

if (postImageInput) { // ensure na isang image lang ang pwedeng i-upload
  try { postImageInput.multiple = false; } catch(_e) {}
}

// create image preview container
function ensurePreviewContainers() {
  if (!postImagePreview) return null; 
  let strip = postImagePreview.querySelector('.post-images-strip');
  if (!strip) {
  
    postImagePreview.innerHTML = '';
    // add Remove button
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'post-image-remove';
    removeBtn.id = 'postImagePreviewRemove';
    removeBtn.textContent = 'x';
    // add preview strip
    strip = document.createElement('div');
    strip.className = 'post-images-strip';
    // add remove button inside the strip
    const count = document.createElement('div');
    count.className = 'image-count-label';
    count.id = 'postImageCountLabel';
    strip.appendChild(count);
    strip.appendChild(removeBtn);
    postImagePreview.appendChild(strip);
    // re-attach remove button handler
    removeBtn.addEventListener('click', () => {
      if (postImageInput) { postImageInput.value = ''; }
      if (postUploadLabel) { postUploadLabel.textContent = 'Upload'; }
      clearPostPreview();
    });
  }
  return strip;
}


// ============================================================================
// SECTION 6: IMAGE LIGHTBOX (FULLSCREEN VIEW)
// ============================================================================

// create or get fullscreen image lightbox overlay
function ensureFsLightbox() {
  let overlay = document.getElementById('fsLightbox');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'fsLightbox';
    overlay.className = 'fs-lightbox-overlay';
    overlay.innerHTML = `
      <div class="fs-lightbox-content">
        <img id="fsLightboxImg" alt="Full image" />
        <button id="fsLightboxClose" class="fs-lightbox-close" aria-label="Close">×</button>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.id === 'fsLightboxClose') {
        overlay.classList.remove('visible');
        const img = document.getElementById('fsLightboxImg');
        if (img) img.removeAttribute('src');
      }
    });
  }
  return overlay;
}

// open image in fullscreen lightbox
function openFsLightbox(src) {
  if (!src) return;
  const overlay = ensureFsLightbox();
  const img = document.getElementById('fsLightboxImg');
  if (img) img.src = src;
  overlay.classList.add('visible');
}

// ============================================================================
// SECTION 7: UTILITY FUNCTIONS
// ============================================================================

// convert relative image paths to full paths
function normalizePostImagePath(imageValue) {
  if (!imageValue) return '';
  if (/^https?:\/\//i.test(imageValue)) return imageValue;
  return imageValue.startsWith('uploads/') ? imageValue : `uploads/post-image/${imageValue}`;
}

function formatTimestampMinimal(value) { // format timestamps in a minimal style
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
  return `${timeShort} · ${dateShort}`; // Older than a week
}

// clear image preview in post composer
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
}

// display selected images in post composer preview
function showPostPreviews(files) {
  if (!files || !files.length || !postImagePreview) return;
  const strip = ensurePreviewContainers();
  if (!strip) return;
  // clear existing first
  strip.querySelectorAll('.thumb-wrapper').forEach(el => el.remove());
  if (postPreviewObjectUrls.length) {
    postPreviewObjectUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch(_){} });
    postPreviewObjectUrls = [];
  }
  const maxThumbs = 1;
  const imageFiles = Array.from(files).filter(f => f.type && f.type.startsWith('image/')).slice(0, maxThumbs);
  imageFiles.forEach(f => {
    const url = URL.createObjectURL(f);
    postPreviewObjectUrls.push(url);
    const wrap = document.createElement('div');
    wrap.className = 'thumb-wrapper';
    const img = document.createElement('img');
    img.src = url;
    img.alt = f.name;
    wrap.appendChild(img);
    strip.insertBefore(wrap, strip.querySelector('.image-count-label'));
  });
  const count = strip.querySelector('.image-count-label');
  if (count) count.textContent = imageFiles.length ? `${imageFiles.length} image${imageFiles.length>1?'s':''} selected` : '';
  postImagePreview.hidden = imageFiles.length === 0;
  strip.classList.toggle('visible', imageFiles.length > 0);
}


// ============================================================================
// SECTION 8: POST IMAGE SELECTION HANDLERS
// ============================================================================

// handle image file selection for new posts
if (postImageInput) {
  postImageInput.addEventListener('change', () => {
    const files = postImageInput.files ? Array.from(postImageInput.files) : [];
    if (!files.length) {
      if (postUploadLabel) { postUploadLabel.textContent = 'Upload'; }
      clearPostPreview();
      return;
    }
    const imageFiles = files.filter(f => f.type && f.type.startsWith('image/'));
    if (!imageFiles.length) {
      alert('Please choose image files.');
      postImageInput.value = '';
      if (postUploadLabel) { postUploadLabel.textContent = 'Upload'; }
      clearPostPreview();
      return;
    }
    if (postUploadLabel) { postUploadLabel.textContent = 'Change Image'; }
    showPostPreviews(imageFiles.slice(0, 1));
  });
}

// Handle removing selected images from post composer
if (postImagePreviewRemove) {
  postImagePreviewRemove.addEventListener('click', () => {
    if (postImageInput) { postImageInput.value = ''; }
    if (postUploadLabel) { postUploadLabel.textContent = 'Upload'; }
    clearPostPreview();
  });
}

// Click handler to open post images in fullscreen lightbox
document.addEventListener('click', (e) => {
  const imgEl = e.target.closest('.post-image-wrapper img.post-image');
  if (imgEl && imgEl.src) {
    openFsLightbox(imgEl.src);
  }
});


// ============================================================================
// SECTION 9: FRIENDS/CONNECTIONS LOADING
// ============================================================================

// Load and display user's friends list
function loadConnections() {
  const listEl = document.getElementById('friendsConnections');
  if (!listEl) return;

  listEl.innerHTML = '<p class="connections-loading">Loading...</p>';

  fetch('friendlist.php?action=friends', { credentials: 'same-origin' })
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
          seeMoreBtn.style.display = 'block';
          seeMoreBtn.onclick = null;
        }
        return;
      }

      const seeMoreBtn = document.getElementById('friendsSeeMore');
      if (seeMoreBtn) {
        seeMoreBtn.style.display = friends.length > 6 ? 'block' : 'block';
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
        // Mark online state for hover indicator if backend provides it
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
// SECTION 10: COMMENTS FUNCTIONALITY
// ============================================================================

// Render a single comment into a post's comment section
function renderCommentInto(postEl, comment) {
  const commentsSection = postEl.querySelector('.comments-section');
  if (!commentsSection) return;
  const timestamp = comment.created_at ? formatTimestampMinimal(comment.created_at) : '';
  const wallOwnerId = Number(postEl.getAttribute('data-user-id')) || 0; // wall owner of the post
  const currentId = Number(window.CURRENT_USER_ID || 0);
  const canDelete = (currentId && (currentId === Number(comment.user_id) || currentId === wallOwnerId));
  const html = `
    <div class="comment-item" data-comment-id="${comment.comment_id}">
      <div class="comment-user-icon">
        <img src="${comment.profile_pic}" />
      </div>
      <div class="comment-content">
        ${ canDelete ? '<button type="button" class="comment-delete-btn" aria-label="Delete comment">×</button>' : '' }
        <div class="comment-user-name">${comment.user_name || 'User'}</div>
        <p class="comment-content-text"></p>
        <div class="comment-timestamp">${timestamp}</div>
      </div>
    </div>`;
  commentsSection.insertAdjacentHTML('afterbegin', html);
  const firstText = commentsSection.querySelector('.comment-item:first-child .comment-content-text');
  if (firstText) firstText.textContent = comment.comment_text || '';
  commentsSection.classList.remove('is-empty');
}

// Fetch comments from server for a specific post
function fetchAndRenderComments(postEl) {
  const postId = postEl.getAttribute('data-post-id');
  if (!postId) return;
  if (postEl.dataset.commentsLoaded === '1') return;
  fetch('logic/get_comments.php?post_id=' + encodeURIComponent(postId))
    .then(res => res.json())
    .then(data => {
      if (!data || !data.success) return;
      const list = Array.isArray(data.comments) ? data.comments : [];
      // Ensure newest-first at the top: sort by created_at descending
      const ts = (v) => {
        const t = new Date(v).getTime();
        return Number.isFinite(t) ? t : 0;
      };
      try { list.sort((a, b) => ts(b?.created_at) - ts(a?.created_at)); } catch(_) {}
      list.forEach(c => renderCommentInto(postEl, c));
      // update count
      const counterBtn = postEl.querySelector('.likes-comment-count');
      if (counterBtn) {
        const match = counterBtn.textContent.match(/(\d+)\s*likes?,\s*(\d+)\s*comments?/i);
        const likes = match ? parseInt(match[1], 10) : 0;
        counterBtn.textContent = `${likes} likes, ${list.length} comments`;
      }
      postEl.dataset.commentsLoaded = '1';
      setupCommentsCollapsing(postEl);
    })
    .catch(() => {});
}

// Initialize comment loading for all posts
function initCommentsLoading() {
  const posts = document.querySelectorAll('.wall-posts');
  posts.forEach(postEl => fetchAndRenderComments(postEl));
}


// ============================================================================
// SECTION 10.1: SEE MORE/LESS COMMENTS (COLLAPSING)
// ============================================================================

const DEFAULT_VISIBLE_COMMENTS = 3;
const SEE_MORE_CHUNK = 5;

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

  // Hide all except the last N (assumes newest-first at top)
  let visibleCount = Math.max(DEFAULT_VISIBLE_COMMENTS, Number(section.dataset.visibleCount || 0) || DEFAULT_VISIBLE_COMMENTS);
  visibleCount = Math.min(visibleCount, total);
  // Hide everything after the first N (newest-first at top)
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

  // Add See Less button (initially only shown after first expansion)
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
      if (idx >= nextVisible) {
        it.style.display = 'none';
        it.classList.add('is-hidden');
      } else {
        it.style.removeProperty('display');
        it.classList.remove('is-hidden');
      }
    });
    // Toggle buttons: show ONLY ONE at a time
    const anyHidden = hiddenCount > 0;
    if (anyHidden) {
      // More to reveal: show only More
      moreBtn.style.display = 'block';
      moreBtn.textContent = `See more comments (${hiddenCount})`;
      lessBtn.style.display = 'none';
    } else {
      // Fully expanded: show only Less if above default
      moreBtn.style.display = 'none';
      lessBtn.style.display = nextVisible > DEFAULT_VISIBLE_COMMENTS ? 'block' : 'none';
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
// SECTION 11: PAGE INITIALIZATION & POST LOADING
// ============================================================================

// Load posts, friends, and initialize features when page loads
window.addEventListener('DOMContentLoaded', () => {
  loadConnections();
  
  // Fetch posts with scope filter (public, me, friends)
  fetch('logic/get_posts.php?scope=me')
    .then(res => res.json())
    .then(data => {
      if (data.success && Array.isArray(data.posts)) {
        postsContainer.innerHTML = '';
        data.posts.forEach(post => {
          const authorId = (post && typeof post.author_id !== 'undefined' && post.author_id !== null) ? post.author_id : post.user_id;
          const profileUrl = authorId ? `view_profile.php?id=${encodeURIComponent(authorId)}` : '#';
          const canDelete = (typeof window.CURRENT_USER_ID !== 'undefined') && (Number(post.user_id) === Number(window.CURRENT_USER_ID));
          const deleteBtn = canDelete ? '<button class="delete-post-button">x</button>' : '';
          const imageSrc = normalizePostImagePath(post.image);
          const hasContent = !!(post.content && String(post.content).trim());
          const contentMarkup = `<div class="post-content${hasContent ? '' : ' post-content-empty'}">${hasContent ? post.content : ''}</div>`;
          const imageMarkup = imageSrc ? `<div class="post-image-wrapper"><img src="${imageSrc}" alt="Post image" class="post-image" onerror="this.style.display='none'" /></div>` : '';
          const likesCount = Number(post.likes_count || 0);
          const commentsCount = Number(post.comments_count || 0);
          const liked = !!post.liked;
          const postHTML = `
            <div class="wall-posts" data-post-id="${post.post_id}" data-user-id="${post.user_id}">
              <div class="post-profile-icon">
                <a href="${profileUrl}" title="View profile">
                  <img src="${post.profile_pic}" />
                </a>
              </div>
              <div class="post-user-name"><a href="${profileUrl}" title="View profile">${post.user_name}</a></div>
              <div class="post-timestamp">${formatTimestampMinimal(post.created_at)}</div>
              ${deleteBtn}
              <button class="report-post-button" data-post-id="${post.post_id}" title="Report post">⚠</button>
              ${contentMarkup}
              ${imageMarkup}
              <button class="post-react-button" aria-pressed="${liked}" >${liked ? 'Unlike' : 'Like'}</button>
              <div class="post-comment-row">
                <textarea class="post-comment-textarea" placeholder="Write a comment..."></textarea>
                <button type="button" class="post-comment-submit">Post</button>
              </div>

              <!-- ADDED LIKES AND COMMENT COUNT - YOSRA -->
              <button class="likes-comment-count">${likesCount} likes, ${commentsCount} comments</button>
              <!-- COMMENTS SECTION -->
              <div class="comments-section is-empty"></div>
            </div>`;
          postsContainer.insertAdjacentHTML('beforeend', postHTML);
        });
        enhanceCommentInputs(); // Add Post button to comment inputs
        initCommentsLoading(); // Load comments for all posts
      }
    })
    .catch(err => {
      postsContainer.innerHTML = '<div style="color:red">Failed to load posts.</div>';
    });
});


// ============================================================================
// SECTION 12: CREATE NEW POST HANDLER
// ============================================================================

// Handle creating a new post when user clicks Post button
postBtn.addEventListener('click', () => {
  const text = postTextarea.value.trim();
  const fileSelected = postImageInput && postImageInput.files && postImageInput.files[0];
  if (!text && !fileSelected) {
    alert('Please add a message or choose an image.');
    return;
  }

  // Send post to backend
  const formData = new FormData();
  formData.append('content', text);

  if (fileSelected) {
    formData.append('image', fileSelected);
  }

  fetch('UserCredentials/post_action.php', {
    method: 'POST',
    body: formData
  })
  .then(async res => {
    if (res.status === 204) { // Handle HTTP 204 No Content
      throw new Error('No response from server (204)');
    }
    let data;
    try {
      data = await res.json();
    } catch (e) {
      throw new Error('Invalid JSON response');
    }
    return data;
  })
  .then(data => {
    if (data.success) {
      // Get current user info from DOM
      const userProfilePhoto = document.getElementById('profilePhoto')?.src || 'images/default-profile-pic.png';
      const userName = document.getElementById('name-description')?.textContent?.trim() || 'Unknown User';
      const currentUserId = window.CURRENT_USER_ID ? String(window.CURRENT_USER_ID) : '';
      const profileUrl = currentUserId ? `view_profile.php?id=${encodeURIComponent(currentUserId)}` : '#';

      // Build new post HTML
      const combinedContent = (typeof data.content === 'string' ? data.content : text) || '';
  const hasContent = !!combinedContent.trim();
  const imageSrc = normalizePostImagePath(data.image);
  const contentMarkup = `<div class="post-content${hasContent ? '' : ' post-content-empty'}">${hasContent ? combinedContent : ''}</div>`;
      const imageMarkup = imageSrc ? `<div class="post-image-wrapper"><img src="${imageSrc}" alt="Post image" class="post-image" onerror="this.style.display='none'" /></div>` : '';
      const postHTML = `
        <div class="wall-posts" data-post-id="${data.post_id}" data-user-id="${window.CURRENT_USER_ID || ''}">
          <div class="post-profile-icon">
            <a href="${profileUrl}" title="View profile">
              <img src="${userProfilePhoto}" />
            </a>
          </div>
          <div class="post-user-name"><a href="${profileUrl}" title="View profile">${userName}</a></div>
          <div class="post-timestamp">${formatTimestampMinimal(new Date())}</div>
          <button class="delete-post-button">Delete</button>
          <button class="report-post-button" data-post-id="${data.post_id}" title="Report post">⚠</button>
          ${contentMarkup}
          ${imageMarkup}
          <button class="post-react-button">Like</button>
          <div class="post-comment-row">
            <textarea class="post-comment-textarea" placeholder="Write a comment..."></textarea>
            <button type="button" class="post-comment-submit">Post</button>
          </div>
          <button class="likes-comment-count">0 likes, 0 comments</button>
          <div class="comments-section is-empty"></div>
        </div>`;
      postsContainer.insertAdjacentHTML('afterbegin', postHTML);
      
      // Clear composer
      postTextarea.value = '';
      clearPostPreview();
      if (postImageInput) {
        postImageInput.value = '';
      }
      if (postUploadLabel) {
        postUploadLabel.textContent = 'Upload';
      }
      
      enhanceCommentInputs();
      // Load comments for the new post
      const newPostEl = postsContainer.querySelector('.wall-posts[data-post-id="' + data.post_id + '"]');
      if (newPostEl) fetchAndRenderComments(newPostEl);
    } else {
      alert('Post failed: ' + data.message);
    }
  })
  .catch(err => {
    alert('Error posting: ' + err.message);
  });
});


// ============================================================================
// SECTION 13: KEYBOARD SHORTCUTS
// ============================================================================

// Submit post with Enter key (Shift+Enter for new line)
if (postTextarea) {
  postTextarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (postBtn && !postBtn.disabled) postBtn.click();
    }
  });
}

// Submit comment with Enter key (Shift+Enter for new line)
document.addEventListener('keydown', (e) => {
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


// ============================================================================
// SECTION 14: COMMENT INPUT ENHANCEMENT
// ============================================================================

// Add Post button to comment textareas
function enhanceCommentInputs() {
  const textareas = document.querySelectorAll('.post-comment-textarea');
  textareas.forEach((ta) => {
    const alreadyWrapped = ta.closest('.post-comment-row');
    if (alreadyWrapped) return;
    const row = document.createElement('div');
    row.className = 'post-comment-row';
    const parent = ta.parentNode;
    if (!parent) return;
    parent.insertBefore(row, ta);
    row.appendChild(ta);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'post-comment-submit';
    btn.textContent = 'Post';
    row.appendChild(btn);
  });
}


// ============================================================================
// SECTION 15: COMMENT SUBMISSION HANDLER
// ============================================================================

// Handle posting a new comment
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.post-comment-submit');
  if (!btn) return;
  const row = btn.closest('.post-comment-row');
  const postEl = btn.closest('.wall-posts');
  if (!row || !postEl) return;
  const textarea = row.querySelector('.post-comment-textarea');
  const text = (textarea?.value || '').trim();
  if (!text) return;
  const postId = postEl.getAttribute('data-post-id');
  if (!postId) return;

  btn.disabled = true; // Prevent double submissions

  const formData = new FormData();
  formData.append('post_id', postId);
  formData.append('comment_text', text);

  fetch('UserCredentials/comment_add.php', {
    method: 'POST',
    body: formData
  })
  .then(async res => {
    let data; try { data = await res.json(); } catch { throw new Error('Invalid JSON'); }
    if (!res.ok || !data.success) throw new Error(data?.message || 'Failed to add comment');
    return data.comment;
  })
  .then(comment => {
    const commentsSection = postEl.querySelector('.comments-section');
    if (!commentsSection) return;
    const timestamp = comment.created_at ? formatTimestampMinimal(comment.created_at) : formatTimestampMinimal(new Date());
    const safeText = comment.comment_text;
    const commentHTML = `
      <div class="comment-item" data-comment-id="${comment.comment_id}">
        <div class="comment-user-icon">
          <img src="${comment.profile_pic}" />
        </div>
        <div class="comment-content">
          <button type="button" class="comment-delete-btn" aria-label="Delete comment">×</button>
          <div class="comment-user-name">${comment.user_name}</div>
          <p class="comment-content-text"></p>
          <div class="comment-timestamp">${timestamp}</div>
        </div>
      </div>`;
    commentsSection.insertAdjacentHTML('afterbegin', commentHTML);
    commentsSection.classList.remove('is-empty');
    const lastTextP = commentsSection.querySelector('.comment-item:last-child .comment-content-text');
    const firstTextP = commentsSection.querySelector('.comment-item:first-child .comment-content-text');
    if (firstTextP) firstTextP.textContent = safeText;
    
    // Update comment count
    const countBtn = postEl.querySelector('.likes-comment-count');
    if (countBtn) {
      const match = countBtn.textContent.match(/(\d+)\s*likes?,\s*(\d+)\s*comments?/i);
      const likes = match ? parseInt(match[1], 10) : 0;
      const comments = match ? parseInt(match[2], 10) + 1 : 1;
      countBtn.textContent = `${likes} likes, ${comments} comments`;
    }
    if (textarea) textarea.value = '';
    // Re-apply collapsing to keep last N visible
    setupCommentsCollapsing(postEl);
  })
  .catch(err => {
    alert('Comment failed: ' + err.message);
  })
  .finally(() => { btn.disabled = false; });
});


// ============================================================================
// SECTION 16: COMMENT DELETION HANDLER
// ============================================================================

// Handle deleting a comment
document.addEventListener('click', (e) => {
  const delBtn = e.target.closest('.comment-delete-btn');
  if (!delBtn) return;
  const commentItem = delBtn.closest('.comment-item');
  const postEl = delBtn.closest('.wall-posts');
  if (!commentItem || !postEl) return;
  const commentId = commentItem.getAttribute('data-comment-id');
  if (!commentId) {
    commentItem.remove(); // Fallback if no ID
    return;
  }
  delBtn.disabled = true;
  fetch('UserCredentials/comment_delete.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'comment_id=' + encodeURIComponent(commentId)
  })
  .then(async res => { let data; try { data = await res.json(); } catch { throw new Error('Invalid JSON'); }
        if (!res.ok || !data.success) throw new Error(data?.message || 'Delete failed');
        return true; })
  .then(() => {
    commentItem.remove();
    const commentsSection = postEl.querySelector('.comments-section');
    if (commentsSection) {
      const remaining = commentsSection.querySelectorAll('.comment-item').length;
      if (remaining === 0) {
        commentsSection.textContent = '';
        commentsSection.classList.add('is-empty');
      }
    }
    const counterBtn = postEl.querySelector('.likes-comment-count');
    if (counterBtn) {
      const match = counterBtn.textContent.match(/(\d+)\s*likes?,\s*(\d+)\s*comments?/i);
      const likes = match ? parseInt(match[1], 10) : 0;
      const comments = Math.max(0, (match ? parseInt(match[2], 10) : 1) - 1);
      counterBtn.textContent = `${likes} likes, ${comments} comments`;
    }
    // Re-apply collapsing to adjust visibility and button
    setupCommentsCollapsing(postEl);
  })
  .catch(err => { alert('Could not delete comment: ' + err.message); })
  .finally(() => { delBtn.disabled = false; });
});


// ============================================================================
// SECTION 17: POST DELETION HANDLER
// ============================================================================

// Handle deleting a post
document.addEventListener('click', function (e) {
  if (e.target.classList.contains('delete-post-button')) {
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
  }
  
  // Ensure clicks on profile links navigate properly
  const linkEl = e.target.closest('.post-profile-icon a, .post-user-name a');
  if (linkEl) {
    window.location.href = linkEl.getAttribute('href');
  }
});


// ============================================================================
// SECTION 18: LIKE/UNLIKE TOGGLE HANDLER
// ============================================================================

// Handle liking/unliking posts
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
// SECTION 18.5: COMMENT TOGGLE (SHOW/HIDE ON LIKE-COMMENT COUNT CLICK)
// ============================================================================

// Handle hiding/showing comments when clicking the like-comment count button
document.addEventListener('click', (e) => {
  const countBtn = e.target.closest('.likes-comment-count');
  if (!countBtn) return;
  
  const postEl = countBtn.closest('.wall-posts');
  if (!postEl) return;
  
  const commentsSection = postEl.querySelector('.comments-section');
  if (!commentsSection) return;
  
  // Toggle the comments section visibility
  const isHidden = commentsSection.classList.contains('comments-hidden');
  
  if (isHidden) {
    // Unhide comments
    commentsSection.classList.remove('comments-hidden');
    countBtn.classList.remove('comments-toggled-off');
  } else {
    // Hide comments
    commentsSection.classList.add('comments-hidden');
    countBtn.classList.add('comments-toggled-off');
  }
});


// ============================================================================
// SECTION 19: BIO EDITING
// ============================================================================

const editBtn = document.querySelector('.about-me-edit');
const bioDiv  = document.querySelector('.biography');

let editing = false;
let stash   = [];          // stores original HTML so we can restore on “Cancel” if you want

if (editBtn && bioDiv) {
  editBtn.addEventListener('click', () => {
    editing ? saveChanges() : startEditing();
  });
}

// Switch to edit mode for bio fields
function startEditing() {
  if (!bioDiv) return;
  editing = true;
  editBtn.textContent = 'Save';
  stash = [...bioDiv.querySelectorAll('.custom-bio')].map(div => div.innerHTML);

  bioDiv.querySelectorAll('.custom-bio').forEach(div => {
    const labelSpan = div.querySelector('.custom-bio-1');
    const labelText = labelSpan.textContent.replace(/\s*$/, '');
    const valueText = div.lastChild.textContent.trim();

    div.innerHTML = `
      <input class="edit-label" type="text" value="${labelText}"
             style="width:90px; border:1px solid #bbb; padding:2px 4px">
      <input class="edit-value" type="text" value="${valueText}"
             style="width:180px; border:1px solid #bbb; padding:2px 4px; margin-left:4px">`;
  });
}

// Save bio changes and persist to server
function saveChanges() {
  if (!bioDiv) return;
  editing = false;
  editBtn.textContent = 'Edit';

  const items = [];
  bioDiv.querySelectorAll('.custom-bio').forEach(div => {
    const newLabel = div.querySelector('.edit-label').value.trim();
    const newValue = div.querySelector('.edit-value').value.trim();
    items.push({ label: newLabel, value: newValue });
    div.innerHTML = `<span class="custom-bio-1">${newLabel} </span>${newValue}`;
  });

  // Save to server
  fetch('UserCredentials/update_bio.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items })
  })
  .then(res => res.json())
  .then(data => {
    if (!data.success) {
      alert('Could not save bio: ' + (data.message || 'Unknown error'));
    }
  })
  .catch(err => {
    alert('Error saving bio: ' + err.message);
  });
}


// ============================================================================
// SECTION 20: APPLY BUTTONS (PROFILE & COVER PHOTOS)
// ============================================================================

// Show Apply button after profile photo change
function showApplyButton() {
    let applyBtn = document.getElementById('applyPhotoBtn');
    
    if (!applyBtn) {
        applyBtn = document.createElement('button');
        applyBtn.id = 'applyPhotoBtn';
        applyBtn.className = 'apply-photo-button';
        applyBtn.textContent = 'Apply';
        
        applyBtn.addEventListener('click', function() { 
            window.location.reload();
        });
        
        const profilePhotoDiv = document.querySelector('.profile-photo');
        if (profilePhotoDiv) {
            profilePhotoDiv.appendChild(applyBtn);
        }
    }
    
    applyBtn.style.display = 'block';
}

// Hide Apply button for profile photo
function hideApplyButton() {
    const applyBtn = document.getElementById('applyPhotoBtn');
    if (applyBtn) {
        applyBtn.style.display = 'none';
    }
}

// Show Apply button after cover photo change
function showCoverApplyButton() {
  let applyBtn = document.getElementById('applyCoverBtn');
  if (!applyBtn) {
    applyBtn = document.createElement('button');
    applyBtn.id = 'applyCoverBtn';
    applyBtn.className = 'apply-photo-button';
    applyBtn.textContent = 'Apply Cover';
    applyBtn.addEventListener('click', function() {
      window.location.reload();
    });
    const coverDiv = document.querySelector('.cover-photo');
    if (coverDiv) coverDiv.appendChild(applyBtn);
  }
  applyBtn.style.display = 'block';
}

// Hide Apply button for cover photo
function hideCoverApplyButton() {
  const applyBtn = document.getElementById('applyCoverBtn');
  if (applyBtn) applyBtn.style.display = 'none';
}


// ============================================================================
// SECTION 21: POST REPORTING
// ============================================================================

// Create report modal
(function createReportModal() {
  const modal = document.createElement('div');
  modal.id = 'reportModal';
  modal.className = 'report-modal';
  modal.innerHTML = `
    <div class="report-modal-content">
      <div class="report-modal-header">
        <h3>Report Post</h3>
        <button class="report-modal-close" aria-label="Close">×</button>
      </div>
      <div class="report-modal-body">
        <p>Why are you reporting this post?</p>
        <div class="report-reasons">
          <label class="report-reason-option">
            <input type="radio" name="report-reason" value="spam" />
            <span>Spam or misleading</span>
          </label>
          <label class="report-reason-option">
            <input type="radio" name="report-reason" value="harassment" />
            <span>Harassment or bullying</span>
          </label>
          <label class="report-reason-option">
            <input type="radio" name="report-reason" value="inappropriate" />
            <span>Inappropriate content</span>
          </label>
          <label class="report-reason-option">
            <input type="radio" name="report-reason" value="misinformation" />
            <span>False information</span>
          </label>
          <label class="report-reason-option">
            <input type="radio" name="report-reason" value="other" />
            <span>Other</span>
          </label>
        </div>
      </div>
      <div class="report-modal-footer">
        <button class="report-cancel-btn">Cancel</button>
        <button class="report-submit-btn">Submit Report</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const closeBtn = modal.querySelector('.report-modal-close');
  const cancelBtn = modal.querySelector('.report-cancel-btn');
  const submitBtn = modal.querySelector('.report-submit-btn');

  function closeModal() {
    modal.classList.remove('visible');
    modal.dataset.postId = '';
    modal.querySelectorAll('input[name="report-reason"]').forEach(input => input.checked = false);
  }

  closeBtn.addEventListener('click', closeModal);
  cancelBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  submitBtn.addEventListener('click', () => {
    const postId = modal.dataset.postId;
    const selectedReason = modal.querySelector('input[name="report-reason"]:checked');
    
    if (!selectedReason) {
      alert('Please select a reason for reporting.');
      return;
    }

    if (!postId) {
      alert('Invalid post ID.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    const formData = new FormData();
    formData.append('post_id', postId);
    formData.append('reason', selectedReason.value);

    fetch('UserCredentials/report_post.php', {
      method: 'POST',
      body: formData
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        alert('Report submitted successfully. Thank you for helping keep our community safe.');
        closeModal();
      } else {
        alert(data.message || 'Failed to submit report. Please try again.');
      }
    })
    .catch(err => {
      alert('Error submitting report: ' + err.message);
    })
    .finally(() => {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Report';
    });
  });
})();

// Handle report button clicks
document.addEventListener('click', (e) => {
  const reportBtn = e.target.closest('.report-post-button');
  if (!reportBtn) return;
  
  const postId = reportBtn.getAttribute('data-post-id');
  if (!postId) return;

  const modal = document.getElementById('reportModal');
  if (modal) {
    modal.dataset.postId = postId;
    modal.classList.add('visible');
  }
});

