(function () {
  const data = window.PHOTO_PAGE_DATA || {};
  const galleryEl = document.getElementById('photoGallery');
  const statusEl = document.getElementById('galleryStatus');
  const albumSelect = document.getElementById('albumSelect');
  const uploadForm = document.getElementById('photoUploadForm');
  const albumForm = document.getElementById('albumCreateForm');
  const deleteAlbumButton = document.getElementById('deleteAlbumButton');
  const isOwner = Boolean(data.isOwner);
  let lightboxOverlay = null;
  let lightboxImage = null;
  let lightboxCaption = null;

  function setStatus(message, type = 'info', autoHide = false) {
    if (!statusEl) {
      return;
    }
    statusEl.textContent = message;
    statusEl.dataset.type = type;
    statusEl.hidden = false;
    if (autoHide) {
      setTimeout(() => {
        statusEl.hidden = true;
      }, 3000);
    }
  }

  function clearStatus() {
    if (!statusEl) {
      return;
    }
    statusEl.hidden = true;
    statusEl.textContent = '';
    statusEl.dataset.type = 'info';
  }

  function formatDate(dateString) {
    if (!dateString) {
      return '';
    }
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) {
      return dateString;
    }
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function ensureLightbox() {
    if (lightboxOverlay) {
      return;
    }
    lightboxOverlay = document.createElement('div');
    lightboxOverlay.className = 'photo-lightbox-overlay';

    const content = document.createElement('div');
    content.className = 'photo-lightbox-content';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'photo-lightbox-close';
    closeBtn.setAttribute('aria-label', 'Close photo');
    closeBtn.textContent = '×';

    lightboxImage = document.createElement('img');
    const captionEl = document.createElement('p');
    captionEl.className = 'photo-lightbox-caption';
    lightboxCaption = captionEl;

    content.appendChild(closeBtn);
    content.appendChild(lightboxImage);
    content.appendChild(captionEl);
    lightboxOverlay.appendChild(content);
    document.body.appendChild(lightboxOverlay);

    closeBtn.addEventListener('click', closeLightbox);
    lightboxOverlay.addEventListener('click', (event) => {
      if (event.target === lightboxOverlay) {
        closeLightbox();
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isLightboxVisible()) {
        closeLightbox();
      }
    });
  }

  function isLightboxVisible() {
    return lightboxOverlay && lightboxOverlay.classList.contains('visible');
  }

  function openLightbox(src, captionText) {
    ensureLightbox();
    if (!lightboxOverlay || !lightboxImage || !lightboxCaption) {
      return;
    }
    lightboxImage.src = src;
    lightboxImage.alt = captionText || 'Album photo';
    lightboxCaption.textContent = captionText || 'Untitled photo';
    lightboxOverlay.classList.add('visible');
  }

  function closeLightbox() {
    if (lightboxOverlay) {
      lightboxOverlay.classList.remove('visible');
    }
  }

  function renderPhotos(photos) {
    if (!galleryEl) {
      return;
    }

    if (!Array.isArray(photos) || photos.length === 0) {
      galleryEl.innerHTML = '<p class="empty-state">No photos yet. Upload some memories.</p>';
      return;
    }

    const markup = photos
      .map((photo) => {
        const photoId = photo.id ? Number(photo.id) : null;
        const captionText = (photo.caption || '').trim();
        const captionHtml = captionText ? escapeHtml(captionText) : '<span class="muted">No caption</span>';
        const uploaded = formatDate(photo.created_at);
        const relativePath = photo.file_path || '';
        const safeRelativePath = escapeHtml(relativePath);
        const fullPath = `../${safeRelativePath}`;
        const captionAttr = captionText ? escapeHtml(captionText) : '';
        const deleteBtn = isOwner && photoId
          ? `<button type="button" class="photo-delete-button" data-photo-id="${photoId}" aria-label="Delete photo" title="Delete photo">×</button>`
          : '';
        return `
          <div class="photo-card" data-photo-src="${fullPath}" data-photo-caption="${captionAttr}" ${photoId ? `data-photo-id="${photoId}"` : ''}>
            ${deleteBtn}
            <img src="${fullPath}" alt="Album photo" loading="lazy" />
            <p class="photo-caption">${captionHtml}</p>
            <span class="photo-date">Uploaded ${uploaded}</span>
          </div>
        `;
      })
      .join('');

    galleryEl.innerHTML = markup;
  }

  async function fetchPhotos(albumId) {
    if (!albumId) {
      renderPhotos([]);
      return;
    }
    try {
      setStatus('Loading photos...', 'info');
      const response = await fetch(`../controllers/photos_api.php?album_id=${encodeURIComponent(albumId)}`, {
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error('Failed to load photos');
      }
      const payload = await response.json();
      if (!payload.success) {
        throw new Error(payload.message || 'Failed to load photos');
      }
      data.photos = payload.photos || [];
      data.selectedAlbumId = albumId;
      renderPhotos(data.photos);
      if (uploadForm) {
        const albumField = uploadForm.querySelector('input[name="album_id"]');
        if (albumField) {
          albumField.value = albumId;
        }
      }
      setStatus(`Showing ${data.photos.length} photo${data.photos.length === 1 ? '' : 's'}.`, 'success', true);
    } catch (error) {
      console.error(error);
      setStatus(error.message || 'Unable to load photos.', 'error');
      renderPhotos([]);
    }
  }

  async function handleAlbumCreate(event) {
    event.preventDefault();
    if (!albumForm) {
      return;
    }
    const formData = new FormData(albumForm);
    try {
      setStatus('Creating album...', 'info');
      const response = await fetch('../controllers/albums.php', {
        method: 'POST',
        body: formData,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch (parseError) {
        payload = null;
      }
      if (!response.ok || !payload || !payload.success || !payload.album) {
        throw new Error((payload && payload.message) || 'Unable to create album');
      }
      const newAlbum = payload.album;
      data.albums = [newAlbum, ...(data.albums || [])];
      if (albumSelect) {
        const option = document.createElement('option');
        option.value = String(newAlbum.id);
        option.textContent = newAlbum.title;
        albumSelect.prepend(option);
        albumSelect.value = String(newAlbum.id);
      }
      if (uploadForm) {
        const albumField = uploadForm.querySelector('input[name="album_id"]');
        if (albumField) {
          albumField.value = newAlbum.id;
        }
      }
      albumForm.reset();
      setStatus('Album created. You can upload photos now.', 'success', true);
      await fetchPhotos(newAlbum.id);
    } catch (error) {
      console.error(error);
      setStatus(error.message || 'Unable to create album.', 'error');
    }
  }

  async function handlePhotoUpload(event) {
    event.preventDefault();
    if (!uploadForm) {
      return;
    }
    const formData = new FormData(uploadForm);
    try {
      setStatus('Uploading photos...', 'info');
      const response = await fetch('../controllers/upload_photo.php', {
        method: 'POST',
        body: formData,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch (parseError) {
        payload = null;
      }
      if (!response.ok || !payload || !payload.success) {
        throw new Error((payload && payload.message) || 'Upload failed');
      }
      uploadForm.reset();
      setStatus(payload.message || 'Uploaded successfully.', 'success', true);
      const albumId = formData.get('album_id');
      if (albumId) {
        await fetchPhotos(albumId);
      }
    } catch (error) {
      console.error(error);
      setStatus(error.message || 'Unable to upload photos.', 'error');
    }
  }

  function initAlbumSelect() {
    if (!albumSelect) {
      return;
    }
    albumSelect.addEventListener('change', (event) => {
      const value = event.target.value;
      if (value) {
        fetchPhotos(value);
      }
    });
  }

  function handleGalleryClick(event) {
    if (isOwner) {
      const deleteButton = event.target.closest('.photo-delete-button');
      if (deleteButton) {
        const photoId = Number(deleteButton.dataset.photoId);
        if (photoId && confirm('Delete this photo?')) {
          deletePhoto(photoId);
        }
        return;
      }
    }

    const targetImage = event.target.closest('.photo-card img');
    if (!targetImage || !galleryEl.contains(targetImage)) {
      return;
    }
    const card = targetImage.closest('.photo-card');
    if (!card) {
      return;
    }
    const src = card.dataset.photoSrc || targetImage.getAttribute('src');
    const caption = card.dataset.photoCaption || targetImage.getAttribute('alt') || '';
    if (src) {
      openLightbox(src, caption);
    }
  }

  function init() {
    renderPhotos(data.photos || []);
    initAlbumSelect();
    if (galleryEl) {
      galleryEl.addEventListener('click', handleGalleryClick);
    }
    if (albumForm && isOwner) {
      albumForm.addEventListener('submit', handleAlbumCreate);
    }
    if (uploadForm && isOwner) {
      uploadForm.addEventListener('submit', handlePhotoUpload);
    }
    if (deleteAlbumButton && isOwner) {
      deleteAlbumButton.addEventListener('click', handleAlbumDeleteClick);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
  async function deletePhoto(photoId) {
    try {
      setStatus('Deleting photo...', 'info');
      const formData = new FormData();
      formData.append('photo_id', String(photoId));
      const response = await fetch('../controllers/delete_photo.php', {
        method: 'POST',
        body: formData,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch (parseError) {
        payload = null;
      }
      if (!response.ok || !payload || !payload.success) {
        throw new Error((payload && payload.message) || 'Unable to delete photo.');
      }
      data.photos = (data.photos || []).filter((photo) => Number(photo.id) !== photoId);
      renderPhotos(data.photos);
      setStatus('Photo deleted.', 'success', true);
    } catch (error) {
      console.error(error);
      setStatus(error.message || 'Unable to delete photo.', 'error');
    }
  }

  function refreshAlbumControls(albums, selectedId) {
    data.albums = albums;
    data.selectedAlbumId = selectedId;
    if (albumSelect) {
      albumSelect.innerHTML = '';
      albums.forEach((album) => {
        const option = document.createElement('option');
        option.value = String(album.id);
        option.textContent = album.title;
        if (Number(album.id) === Number(selectedId)) {
          option.selected = true;
        }
        albumSelect.appendChild(option);
      });
      if (albums.length && !albumSelect.value) {
        albumSelect.value = String(albums[0].id);
        selectedId = albums[0].id;
      }
    }
    if (deleteAlbumButton) {
      deleteAlbumButton.disabled = !albums.length;
    }
    if (uploadForm) {
      const albumField = uploadForm.querySelector('input[name="album_id"]');
      if (albumField) {
        albumField.value = selectedId ? String(selectedId) : '';
      }
    }
  }

  async function handleAlbumDeleteClick() {
    const albumId = Number(data.selectedAlbumId || (albumSelect && albumSelect.value));
    if (!albumId) {
      return;
    }
    if (!confirm('Delete this album and all of its photos?')) {
      return;
    }

    try {
      setStatus('Deleting album...', 'info');
      const body = new URLSearchParams();
      body.append('album_id', String(albumId));
      const response = await fetch('../controllers/delete_album.php', {
        method: 'POST',
        body,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch (parseError) {
        payload = null;
      }
      if (!response.ok || !payload || !payload.success) {
        throw new Error((payload && payload.message) || 'Unable to delete album.');
      }
      const albums = payload.albums || [];
      const selected = payload.selectedAlbumId || (albums[0] ? albums[0].id : 0);
      refreshAlbumControls(albums, selected);
      setStatus('Album deleted.', 'success', true);
      if (selected) {
        await fetchPhotos(selected);
      } else {
        renderPhotos([]);
      }
    } catch (error) {
      console.error(error);
      setStatus(error.message || 'Unable to delete album.', 'error');
    }
  }
})();
