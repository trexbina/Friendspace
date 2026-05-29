// ============================================================================
// THEME LOADER - Shared across all pages (persisted per user)
// ============================================================================
(function () {

  // mga presets ra ni
  if (!window.THEME_COLORS) {
    window.THEME_COLORS = {
      blue: '#2b7ddb',
      purple: '#8b5cf6',
      pink: '#ec4899',
    };
  }
  if (!window.BACKGROUND_COLORS) {
    window.BACKGROUND_COLORS = {
      white: '#cfcfcf09',
      lightGray: '#f5f5f5',
      dark: '#0d0d0d',
    };
  }
  if (!window.BIO_LABEL_COLORS) {
    window.BIO_LABEL_COLORS = {
      gray: '#d3d3d3',
      blue: '#2b7ddb',
      purple: '#8b5cf6',
    };
  }
  if (!window.BIO_VALUE_COLORS) {
    window.BIO_VALUE_COLORS = {
      black: '#6e6e6e',
      darkGray: '#333333',
      blue: '#1a5490',
    };
  }

  const ctx = window.THEME_CONTEXT || {};
  const currentUserId = Number(ctx.currentUserId || 0);
  const viewUserId = Number(ctx.viewUserId || ctx.currentUserId || 0);
  const apiUrl = ctx.apiUrl || 'theme/ui_settings.php';
  const canPersist = Boolean(currentUserId && viewUserId && currentUserId === viewUserId);
  const allowLocalCache = canPersist;
  const storagePrefix = viewUserId ? `theme:${viewUserId}:` : 'theme:global:';
  const DEFAULT_SETTINGS = {
    themeColor: window.THEME_COLORS.blue,
    backgroundColor: window.BACKGROUND_COLORS.white,
    bioLabelColor: window.BIO_LABEL_COLORS.gray,
    bioValueColor: window.BIO_VALUE_COLORS.black,
    backgroundImage: null,
    backgroundImageMode: 'fit',
    profileMusic: null,
  };

  const BACKGROUND_IMAGE_MODES = {
    fit: {
      size: 'cover',
      repeat: 'no-repeat',
      position: 'center center',
    },
    tile: {
      size: 'auto',
      repeat: 'repeat',
      position: '0 0',
    },
  };

  const SAVE_LABEL = 'Save';
  const SAVING_LABEL = 'Saving...';

  let state = { ...DEFAULT_SETTINGS };
  let pickerPanelRef = null;
  let saveButtonRef = null;
  let statusTimer = null;
  let isDirty = false;
  
  // use a persistent global audio element that survives page navigation
  let profileAudioElement = window.__profileAudioElement || null;
  let musicTimeInterval = null;

  const isDashboardPage = (() => {
    try {
      const path = (window.location && window.location.pathname) || '';
      return typeof path === 'string' && path.toLowerCase().indexOf('/dashboard.php') !== -1;
    } catch (error) {
      return false;
    }
  })();

  const isFriendlistPage = (() => {
    try {
      const path = (window.location && window.location.pathname) || '';
      return typeof path === 'string' && path.toLowerCase().indexOf('/friendlist.php') !== -1;
    } catch (error) {
      return false;
    }
  })();

  bootstrapTheme();
  loadRemoteSettings().then(() => {
    // initialize music after settings are loaded to ensure correct profile context
    initProfileMusic();
  }).catch(() => {
    // even if remote settings fail, initialize music with current state
    initProfileMusic();
  });
  initThemeCustomization();

  // ---------------------------------------------------------------------------
  // Theme application helpers
  // ---------------------------------------------------------------------------
  function applyThemeColor(color, options = {}) {
    if (!color) {
      return;
    }
    document.documentElement.style.setProperty('--theme-color', color);
    if (options.saveLocal !== false) {
      setLocalValue('themeColor', color);
    }
    updateState('themeColor', color, options);
  }

  function applyBackgroundColor(color, options = {}) {
    if (!color) {
      return;
    }
    if (document.body) {
      document.body.style.backgroundColor = color;
    }
    if (options.saveLocal !== false) {
      setLocalValue('backgroundColor', color);
    }
    updateState('backgroundColor', color, options);
  }

  function applyBioLabelColor(color, options = {}) {
    if (!color) {
      return;
    }
    document.documentElement.style.setProperty('--bio-label-color', color);
    if (options.saveLocal !== false) {
      setLocalValue('bioLabelColor', color);
    }
    updateState('bioLabelColor', color, options);
  }

  function applyBioValueColor(color, options = {}) {
    if (!color) {
      return;
    }
    document.documentElement.style.setProperty('--bio-value-color', color);
    if (options.saveLocal !== false) {
      setLocalValue('bioValueColor', color);
    }
    updateState('bioValueColor', color, options);
  }

  function setBackgroundImageStyles(imagePath, mode) {
    if (!document.body) {
      return;
    }
    if (!imagePath) {
      document.body.style.backgroundImage = 'none';
      document.body.style.backgroundSize = '';
      document.body.style.backgroundRepeat = '';
      document.body.style.backgroundPosition = '';
      return;
    }
    const normalizedMode = BACKGROUND_IMAGE_MODES[mode] ? mode : DEFAULT_SETTINGS.backgroundImageMode;
    const modeConfig = BACKGROUND_IMAGE_MODES[normalizedMode];
    document.body.style.backgroundImage = `url("${imagePath}")`;
    document.body.style.backgroundSize = modeConfig.size;
    document.body.style.backgroundRepeat = modeConfig.repeat;
    document.body.style.backgroundPosition = modeConfig.position;
  }

  function applyBackgroundImage(imagePath, options = {}) {
    // Explicitly clear the background image when none is provided
    // This ensures we don't show a previous user's image when navigating between profiles
    const normalizedImage = imagePath || null;
    if (!normalizedImage) {
      setBackgroundImageStyles(null);
      if (options.saveLocal !== false) {
        setLocalValue('backgroundImage', '');
      }
      updateState('backgroundImage', null, options);
      return;
    }
    const mode = options.backgroundImageMode || state.backgroundImageMode || DEFAULT_SETTINGS.backgroundImageMode;
    setBackgroundImageStyles(normalizedImage, mode);
    if (options.saveLocal !== false) {
      setLocalValue('backgroundImage', normalizedImage);
    }
    updateState('backgroundImage', normalizedImage, options);
  }

  function applyBackgroundImageMode(mode, options = {}) {
    const normalizedMode = BACKGROUND_IMAGE_MODES[mode] ? mode : DEFAULT_SETTINGS.backgroundImageMode;
    if (options.saveLocal !== false) {
      setLocalValue('backgroundImageMode', normalizedMode);
    }
    updateState('backgroundImageMode', normalizedMode, options);
    setBackgroundImageStyles(state.backgroundImage || null, normalizedMode);
  }

  function applyProfileMusic(musicPath, options = {}) {
    const normalizedMusic = musicPath || null;
    if (options.saveLocal !== false) {
      setLocalValue('profileMusic', normalizedMusic || '');
    }
    updateState('profileMusic', normalizedMusic, options);
    // Music playback is handled by initProfileMusic
  }

  function applyAll(settings, options = {}) {
    if (!settings) {
      return;
    }
    applyThemeColor(settings.themeColor || DEFAULT_SETTINGS.themeColor, options);
    applyBackgroundColor(settings.backgroundColor || DEFAULT_SETTINGS.backgroundColor, options);
    applyBioLabelColor(settings.bioLabelColor || DEFAULT_SETTINGS.bioLabelColor, options);
    applyBioValueColor(settings.bioValueColor || DEFAULT_SETTINGS.bioValueColor, options);
    // Always apply background image last, whether it's a new image or null (clear it)
    const bgMode = settings.backgroundImageMode || DEFAULT_SETTINGS.backgroundImageMode;
    applyBackgroundImageMode(bgMode, options);
    const bgImage = settings.backgroundImage || null;
    applyBackgroundImage(bgImage, options);
    // Apply profile music
    const music = settings.profileMusic || null;
    applyProfileMusic(music, options);
  }

  function updateState(key, value, options = {}) {
    state[key] = value;
    refreshPickerSelections();
    if (options.skipDirty) {
      return;
    }
    setDirty(true);
  }

  async function persistSettings() {
    if (!canPersist || !apiUrl) {
      return;
    }
    const payload = {
      settings: {
        themeColor: state.themeColor,
        backgroundColor: state.backgroundColor,
        bioLabelColor: state.bioLabelColor,
        bioValueColor: state.bioValueColor,
        backgroundImage: state.backgroundImage || null,
        backgroundImageMode: state.backgroundImageMode || DEFAULT_SETTINGS.backgroundImageMode,
        profileMusic: state.profileMusic || null,
      },
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error('Server rejected theme settings.');
    }

    const result = await response.json();
    if (!result || !result.success) {
      throw new Error((result && result.message) || 'Unexpected response while saving settings.');
    }
  }

  function setDirty(flag, options = {}) {
    if (!canPersist) {
      return;
    }
    isDirty = Boolean(flag);
    if (!saveButtonRef) {
      return;
    }
    if (!options.preserveMessage) {
      if (statusTimer) {
        clearTimeout(statusTimer);
        statusTimer = null;
      }
      saveButtonRef.textContent = SAVE_LABEL;
    }
    if (!saveButtonRef.classList.contains('is-saving')) {
      saveButtonRef.disabled = !isDirty;
    }
  }

  function setSavingState(isSaving) {
    if (!saveButtonRef) {
      return;
    }
    saveButtonRef.classList.toggle('is-saving', Boolean(isSaving));
    if (isSaving) {
      if (statusTimer) {
        clearTimeout(statusTimer);
        statusTimer = null;
      }
      saveButtonRef.textContent = SAVING_LABEL;
      saveButtonRef.disabled = true;
    } else if (!statusTimer) {
      saveButtonRef.textContent = SAVE_LABEL;
      saveButtonRef.disabled = !isDirty;
    }
  }

  function flashSaveMessage(message, options = {}) {
    if (!saveButtonRef) {
      return;
    }
    if (statusTimer) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }
    saveButtonRef.textContent = message;
    if (typeof options.disableButton === 'boolean') {
      saveButtonRef.disabled = options.disableButton;
    }
    statusTimer = setTimeout(() => {
      statusTimer = null;
      saveButtonRef.textContent = SAVE_LABEL;
      saveButtonRef.disabled = !isDirty;
    }, options.duration || 1800);
  }

  async function handleSaveClick() {
    if (!canPersist || !isDirty || !saveButtonRef) {
      return;
    }
    setSavingState(true);
    try {
      await persistSettings();
      setDirty(false, { preserveMessage: true });
      flashSaveMessage('Saved!', { disableButton: true });
    } catch (error) {
      console.error('Theme save failed', error);
      flashSaveMessage('Retry', { disableButton: false, duration: 2200 });
      alert('Unable to save theme changes. Please try again.');
      setDirty(true);
    } finally {
      setSavingState(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Local storage helpers (namespaced per viewed user)
  // ---------------------------------------------------------------------------
  function getLocalValue(key) {
    if (!allowLocalCache) {
      return null;
    }
    try {
      return localStorage.getItem(storagePrefix + key);
    } catch (error) {
      return null;
    }
  }

  function setLocalValue(key, value) {
    if (!allowLocalCache) {
      return;
    }
    try {
      localStorage.setItem(storagePrefix + key, value);
    } catch (error) {
      /* ignore storage errors */
    }
  }

  function bootstrapTheme() {
    const initial = { ...DEFAULT_SETTINGS };
    if (allowLocalCache) {
      ['themeColor', 'backgroundColor', 'bioLabelColor', 'bioValueColor', 'backgroundImage', 'backgroundImageMode', 'profileMusic'].forEach((key) => {
        const stored = getLocalValue(key);
        if (stored) {
          initial[key] = stored;
        }
      });
    }
    if (!BACKGROUND_IMAGE_MODES[initial.backgroundImageMode]) {
      initial.backgroundImageMode = DEFAULT_SETTINGS.backgroundImageMode;
    }
    applyAll(initial, { skipDirty: true, saveLocal: false });
    state = { ...state, ...initial };
  }

  async function loadRemoteSettings() {
    if (!viewUserId || !apiUrl) {
      return Promise.resolve();
    }
    const url = apiUrl.indexOf('?') === -1
      ? `${apiUrl}?user_id=${encodeURIComponent(viewUserId)}`
      : `${apiUrl}&user_id=${encodeURIComponent(viewUserId)}`;

    try {
      const response = await fetch(url, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error('Unable to load theme settings.');
      }
      const payload = await response.json();
      if (payload && payload.success && payload.settings) {
        const remoteSettings = { ...DEFAULT_SETTINGS, ...payload.settings };
        if (!remoteSettings.backgroundImageMode || !BACKGROUND_IMAGE_MODES[remoteSettings.backgroundImageMode]) {
          remoteSettings.backgroundImageMode = DEFAULT_SETTINGS.backgroundImageMode;
        }
        applyAll(remoteSettings, { skipDirty: true, saveLocal: allowLocalCache });
        state = { ...state, ...remoteSettings };
        refreshPickerSelections();
        setDirty(false);
      }
    } catch (error) {
      console.warn('Theme settings fetch failed', error);
    }
  }

  // ---------------------------------------------------------------------------
  // Profile music management
  // ---------------------------------------------------------------------------
  function initProfileMusic() {
    // Stop music on friendlist page - it's not a profile page
    if (isFriendlistPage) {
      if (profileAudioElement) {
        if (!profileAudioElement.paused) {
          profileAudioElement.pause();
          profileAudioElement.currentTime = 0;
        }
        profileAudioElement.src = '';
      }
      return;
    }
    // Check if audio element already exists in DOM (from previous page)
    let existingAudio = document.querySelector('audio[data-profile-music]');
    
    // If we have a global reference but it's not in DOM, try to reattach it
    if (profileAudioElement && !profileAudioElement.parentNode) {
      document.body.appendChild(profileAudioElement);
      existingAudio = profileAudioElement;
    } else if (existingAudio) {
      profileAudioElement = existingAudio;
    } else if (!profileAudioElement) {
      // Create audio element if it doesn't exist
      profileAudioElement = document.createElement('audio');
      profileAudioElement.setAttribute('data-profile-music', 'true');
      profileAudioElement.loop = true;
      profileAudioElement.preload = 'auto';
      profileAudioElement.style.display = 'none';
      document.body.appendChild(profileAudioElement);
      existingAudio = null; // Mark as newly created
      
      // Store globally for persistence across page navigation
      window.__profileAudioElement = profileAudioElement;
    } else {
      existingAudio = null;
    }
    
    // Restore playback state from sessionStorage if available
    // This handles page refreshes and initial page loads
    // Only restore if we find stored music that was explicitly set (has a non-empty value)
    if (!existingAudio || !profileAudioElement.src) {
      try {
        const storedMusic = sessionStorage.getItem('profileMusic:current');
        const storedUserId = sessionStorage.getItem('profileMusic:userId');
        const storedViewingUserId = sessionStorage.getItem('profileMusic:viewingUserId');
        const musicWasSet = sessionStorage.getItem('profileMusic:wasSet');
        
        // Restore if:
        // 1. We have stored music AND
        // 2. We're viewing the same user as before (currentUserId and viewUserId match) AND
        // 3. Music was explicitly set (flag indicates it was intentionally saved)
        if (storedMusic && storedUserId && storedViewingUserId && musicWasSet === 'true' &&
            Number(storedUserId) === currentUserId && 
            Number(storedViewingUserId) === viewUserId) {
          // Restore the music source
          profileAudioElement.src = storedMusic;
          // Try to restore playback position if available
          const storedTime = sessionStorage.getItem('profileMusic:time');
          if (storedTime) {
            profileAudioElement.currentTime = parseFloat(storedTime);
          }
          // Attempt to play (may fail due to browser autoplay policies)
          profileAudioElement.play().catch((error) => {
            console.warn('Could not autoplay profile music:', error);
          });
        } else if (!musicWasSet || musicWasSet !== 'true') {
          // Clear stale music data if it wasn't explicitly set
          try {
            sessionStorage.removeItem('profileMusic:current');
            sessionStorage.removeItem('profileMusic:userId');
            sessionStorage.removeItem('profileMusic:viewingUserId');
            sessionStorage.removeItem('profileMusic:time');
            sessionStorage.removeItem('profileMusic:wasSet');
          } catch (e) {
            // Ignore errors
          }
          // Stop any playing music
          if (profileAudioElement && !profileAudioElement.paused) {
            profileAudioElement.pause();
            profileAudioElement.currentTime = 0;
            profileAudioElement.src = '';
          }
        }
      } catch (error) {
        console.warn('Could not restore music from sessionStorage:', error);
      }
    }

    // Check if viewing own profile
    const isOwnProfile = currentUserId && viewUserId && currentUserId === viewUserId;
    
    // Check if we have stored music for current user
    const storedMusic = sessionStorage.getItem('profileMusic:current');
    const storedUserId = sessionStorage.getItem('profileMusic:userId');
    const storedViewingUserId = sessionStorage.getItem('profileMusic:viewingUserId');
    const hasStoredOwnMusic = storedMusic && storedUserId && storedViewingUserId &&
                             Number(storedUserId) === currentUserId && 
                             Number(storedViewingUserId) === viewUserId;
    
    // If viewing own profile and has music (from state or stored), store it and play
    if (isOwnProfile && (state.profileMusic || hasStoredOwnMusic)) {
      const musicToPlay = state.profileMusic || storedMusic;
      
      if (musicToPlay) {
        try {
          sessionStorage.setItem('profileMusic:current', musicToPlay);
          sessionStorage.setItem('profileMusic:userId', String(currentUserId));
          sessionStorage.setItem('profileMusic:viewingUserId', String(viewUserId));
          sessionStorage.setItem('profileMusic:wasSet', 'true');
        } catch (error) {
          console.warn('Could not store music in sessionStorage:', error);
        }
        
        // Get current src (handle both full URL and relative path)
        const currentSrc = profileAudioElement.src || '';
        const currentSrcPath = currentSrc ? new URL(currentSrc, window.location.origin).pathname : '';
        const newSrcPath = musicToPlay.startsWith('/') ? musicToPlay : '/' + musicToPlay;
        
        // Only change music if it's different from what's currently playing
        if (currentSrcPath !== newSrcPath && !currentSrc.endsWith(musicToPlay)) {
          const wasPlaying = !profileAudioElement.paused;
          const currentTime = profileAudioElement.currentTime;
          
          profileAudioElement.src = musicToPlay;
          if (wasPlaying) {
            profileAudioElement.currentTime = currentTime;
            profileAudioElement.play().catch((error) => {
              console.warn('Could not play profile music:', error);
            });
          } else {
            // Attempt to play (may fail due to browser autoplay policies)
            profileAudioElement.play().catch((error) => {
              console.warn('Could not autoplay profile music:', error);
            });
          }
        } else if (profileAudioElement.paused && profileAudioElement.src) {
          // Resume if it was paused and has a source
          profileAudioElement.play().catch((error) => {
            console.warn('Could not resume profile music:', error);
          });
        }
      }
    } else if (isOwnProfile && !state.profileMusic && !hasStoredOwnMusic) {
      // Own profile but no music - clear stored music and stop playback
      try {
        sessionStorage.removeItem('profileMusic:current');
        sessionStorage.removeItem('profileMusic:userId');
        sessionStorage.removeItem('profileMusic:viewingUserId');
        sessionStorage.removeItem('profileMusic:time');
        sessionStorage.removeItem('profileMusic:wasSet');
      } catch (error) {
        console.warn('Could not clear music from sessionStorage:', error);
      }
      if (profileAudioElement && !profileAudioElement.paused) {
        profileAudioElement.pause();
        profileAudioElement.currentTime = 0;
        profileAudioElement.src = '';
      }
    } else if (!isOwnProfile) {
      // Viewing someone else's profile - always play their music
      if (state.profileMusic) {
        // Store the music and viewing context for restoration on page refresh
        try {
          sessionStorage.setItem('profileMusic:current', state.profileMusic);
          sessionStorage.setItem('profileMusic:userId', String(currentUserId));
          sessionStorage.setItem('profileMusic:viewingUserId', String(viewUserId));
          sessionStorage.setItem('profileMusic:wasSet', 'true');
        } catch (error) {
          console.warn('Could not store music in sessionStorage:', error);
        }

        // Play the viewed profile's music
        const currentSrc = profileAudioElement.src || '';
        const currentSrcPath = currentSrc ? new URL(currentSrc, window.location.origin).pathname : '';
        const newSrcPath = state.profileMusic.startsWith('/') ? state.profileMusic : '/' + state.profileMusic;
        
        // Only change music if it's different from what's currently playing
        if (currentSrcPath !== newSrcPath && !currentSrc.endsWith(state.profileMusic)) {
          profileAudioElement.src = state.profileMusic;
          profileAudioElement.play().catch((error) => {
            console.warn('Could not autoplay profile music:', error);
          });
        } else if (profileAudioElement.paused && profileAudioElement.src) {
          // Resume if paused
          profileAudioElement.play().catch((error) => {
            console.warn('Could not resume profile music:', error);
          });
        }
      } else {
        // Viewing profile with no music - stop playback
        if (profileAudioElement && !profileAudioElement.paused) {
          profileAudioElement.pause();
          profileAudioElement.currentTime = 0;
          profileAudioElement.src = '';
        }
      }
    }

    // Save playback time periodically (only set up once)
    if (profileAudioElement && !profileAudioElement.paused && !musicTimeInterval) {
      musicTimeInterval = setInterval(() => {
        try {
          if (profileAudioElement && !profileAudioElement.paused) {
            sessionStorage.setItem('profileMusic:time', String(profileAudioElement.currentTime));
          }
        } catch (error) {
          // Ignore storage errors
        }
      }, 1000);
    } else if (profileAudioElement && profileAudioElement.paused && musicTimeInterval) {
      // Clear interval if music is paused
      clearInterval(musicTimeInterval);
      musicTimeInterval = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Theme customization launcher (dashboard only)
  // ---------------------------------------------------------------------------
  
  function attachBackgroundImageUpload(fileInput, removeBtn, previewContainer) {
    if (!fileInput || !removeBtn || !previewContainer) {
      return;
    }

    // Show current image preview and remove button if image exists
    function updatePreview() {
      if (state.backgroundImage) {
        previewContainer.style.backgroundImage = `url("${state.backgroundImage}")`;
        previewContainer.style.display = 'block';
        removeBtn.style.display = 'inline-block';
      } else {
        previewContainer.style.backgroundImage = 'none';
        previewContainer.style.display = 'none';
        removeBtn.style.display = 'none';
      }
    }

    updatePreview();

    // Handle file selection
    fileInput.addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) {
        return;
      }

      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        alert('Please select a valid image file (JPEG, PNG, GIF, or WebP)');
        fileInput.value = '';
        return;
      }

      // Upload file
      const formData = new FormData();
      formData.append('backgroundImage', file);

      try {
        const response = await fetch('theme/upload_background.php', {
          method: 'POST',
          credentials: 'include',
          body: formData,
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || 'Upload failed');
        }

        const result = await response.json();
        if (result.success && result.imagePath) {
          applyBackgroundImage(result.imagePath);
          updatePreview();
        } else {
          throw new Error(result.message || 'Upload failed');
        }
      } catch (error) {
        console.error('Background image upload failed', error);
        alert('Failed to upload image: ' + error.message);
        fileInput.value = '';
      }
    });

    // Handle remove button
    removeBtn.addEventListener('click', () => {
      applyBackgroundImage(null);
      fileInput.value = '';
      updatePreview();
    });
  }

  function initThemeCustomization() {
    if (!isDashboardPage) {
      return;
    }

    if (document.getElementById('themeSidebar')) {
      return;
    }

    // Sidebar container
    const sidebar = document.createElement('aside');
    sidebar.id = 'themeSidebar';
    sidebar.className = 'theme-sidebar';
    sidebar.innerHTML = `
      <div class="theme-sidebar-header">
        <span>Theme Customizer</span>
        <button type="button" class="theme-sidebar-close" title="Close">&times;</button>
      </div>
      <div class="theme-sidebar-content">
        <div class="theme-section">
          <div class="theme-section-title">Theme Color</div>
          <div class="theme-color-options">
            <button class="theme-color-option" data-color="${window.THEME_COLORS.blue}" style="background-color: ${window.THEME_COLORS.blue}" title="Blue"></button>
            <button class="theme-color-option" data-color="${window.THEME_COLORS.pink}" style="background-color: ${window.THEME_COLORS.pink}" title="Pink"></button>
            <button class="theme-color-option" data-color="${window.THEME_COLORS.purple}" style="background-color: ${window.THEME_COLORS.purple}" title="Purple"></button>
            <input type="color" class="theme-color-option color-wheel" title="Custom" aria-label="Custom color picker" />
          </div>
        </div>
        <div class="theme-section">
          <div class="theme-section-title">Background Color</div>
          <div class="theme-color-options">
            <button class="theme-color-option bg-color-option" data-bg-color="${window.BACKGROUND_COLORS.white}" style="background-color: ${window.BACKGROUND_COLORS.white}; border: 2px solid #e9e9e9ff;" title="White"></button>
            <button class="theme-color-option bg-color-option" data-bg-color="${window.BACKGROUND_COLORS.lightGray}" style="background-color: ${window.BACKGROUND_COLORS.lightGray}" title="Light Gray"></button>
            <button class="theme-color-option bg-color-option" data-bg-color="${window.BACKGROUND_COLORS.dark}" style="background-color: ${window.BACKGROUND_COLORS.dark}" title="Dark"></button>
            <input type="color" class="theme-color-option bg-color-option color-wheel bg-color-wheel" title="Custom Background" aria-label="Custom background color picker" />
          </div>
        </div>
        <div class="theme-section">
          <div class="theme-section-title">Bio Label Color</div>
          <div class="theme-color-options">
            <button class="theme-color-option bio-label-color-option" data-bio-label-color="${window.BIO_LABEL_COLORS.gray}" style="background-color: ${window.BIO_LABEL_COLORS.gray}" title="Gray"></button>
            <button class="theme-color-option bio-label-color-option" data-bio-label-color="${window.BIO_LABEL_COLORS.blue}" style="background-color: ${window.BIO_LABEL_COLORS.blue}" title="Blue"></button>
            <button class="theme-color-option bio-label-color-option" data-bio-label-color="${window.BIO_LABEL_COLORS.purple}" style="background-color: ${window.BIO_LABEL_COLORS.purple}" title="Purple"></button>
            <input type="color" class="theme-color-option bio-label-color-option color-wheel bio-label-color-wheel" title="Custom Label" aria-label="Custom bio label color picker" />
          </div>
        </div>
        <div class="theme-section">
          <div class="theme-section-title">Bio Value Color</div>
          <div class="theme-color-options">
            <button class="theme-color-option bio-value-color-option" data-bio-value-color="${window.BIO_VALUE_COLORS.black}" style="background-color: ${window.BIO_VALUE_COLORS.black}" title="Black"></button>
            <button class="theme-color-option bio-value-color-option" data-bio-value-color="${window.BIO_VALUE_COLORS.darkGray}" style="background-color: ${window.BIO_VALUE_COLORS.darkGray}" title="Dark Gray"></button>
            <button class="theme-color-option bio-value-color-option" data-bio-value-color="${window.BIO_VALUE_COLORS.blue}" style="background-color: ${window.BIO_VALUE_COLORS.blue}" title="Blue"></button>
            <input type="color" class="theme-color-option bio-value-color-option color-wheel bio-value-color-wheel" title="Custom Value" aria-label="Custom bio value color picker" />
          </div>
        </div>
        <div class="theme-section">
          <div class="theme-section-title">Background Image</div>
          <div class="theme-bg-image-container">
            <div class="theme-bg-image-preview" id="themeBgImagePreview"></div>
            <input type="file" id="themeBgImageInput" class="theme-bg-image-input" accept="image/jpeg,image/png,image/gif,image/webp" />
            <label for="themeBgImageInput" class="theme-bg-image-label">Choose Image</label>
            <button type="button" class="theme-bg-image-remove-btn" id="themeBgImageRemoveBtn" style="display: none;">Remove</button>
          </div>
          <div class="theme-bg-mode-options">
            <label class="theme-bg-mode-option">
              <input type="radio" name="themeBgMode" value="fit" checked />
              <span>Fit screen</span>
            </label>
            <label class="theme-bg-mode-option">
              <input type="radio" name="themeBgMode" value="tile" />
              <span>Tiled</span>
            </label>
          </div>
        </div>
        <div class="theme-section">
          <div class="theme-section-title">Profile Music</div>
          <div class="theme-music-container">
            <div class="theme-music-status" id="themeMusicStatus">No music file</div>
            <input type="file" id="themeMusicInput" class="theme-music-input" accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm,audio/aac,audio/flac" />
            <label for="themeMusicInput" class="theme-music-label">Choose Music</label>
            <button type="button" class="theme-music-remove-btn" id="themeMusicRemoveBtn" style="display: none;">Remove</button>
          </div>
        </div>
        <div class="theme-sidebar-footer">
          <button type="button" class="theme-save-button" ${canPersist ? '' : 'disabled'}>${canPersist ? 'Save' : 'View Only'}</button>
        </div>
      </div>
    `;

    document.body.appendChild(sidebar);
    pickerPanelRef = sidebar;
    saveButtonRef = sidebar.querySelector('.theme-save-button');
    if (saveButtonRef) {
      if (canPersist) {
        saveButtonRef.disabled = true;
        saveButtonRef.addEventListener('click', handleSaveClick);
      } else {
        saveButtonRef.disabled = true;
        saveButtonRef.classList.add('is-view-only');
      }
    }

    // Sidebar open button
    let openBtn = document.getElementById('themeSidebarOpenBtn');
    if (!openBtn) {
      openBtn = document.createElement('button');
      openBtn.id = 'themeSidebarOpenBtn';
      openBtn.className = 'theme-sidebar-open-btn';
      openBtn.innerHTML = '⋮';
      openBtn.setAttribute('aria-label', 'Open theme customizer');
      openBtn.title = 'Customize theme';
      document.body.appendChild(openBtn);
    }
    openBtn.addEventListener('click', () => {
      sidebar.classList.add('visible');
    });
    sidebar.querySelector('.theme-sidebar-close').addEventListener('click', () => {
      sidebar.classList.remove('visible');
    });

    // Dismiss sidebar on outside click
    document.addEventListener('click', (event) => {
      if (!sidebar.contains(event.target) && event.target !== openBtn) {
        sidebar.classList.remove('visible');
      }
    });

    sidebar.addEventListener('click', (event) => {
      const colorBtn = event.target.closest('button.theme-color-option');
      if (colorBtn && !colorBtn.classList.contains('bg-color-option') && !colorBtn.classList.contains('bio-label-color-option') && !colorBtn.classList.contains('bio-value-color-option')) {
        const selectedColor = colorBtn.getAttribute('data-color');
        if (selectedColor) {
          applyThemeColor(selectedColor);
          highlightSelection('button.theme-color-option', 'data-color', selectedColor);
          syncColorWheel(sidebar.querySelector('input.color-wheel'), selectedColor);
        }
        return;
      }
      const bgBtn = event.target.closest('button.bg-color-option');
      if (bgBtn) {
        const bg = bgBtn.getAttribute('data-bg-color');
        if (bg) {
          applyBackgroundColor(bg);
          highlightSelection('button.bg-color-option', 'data-bg-color', bg);
          syncColorWheel(sidebar.querySelector('input.bg-color-wheel'), bg);
        }
        return;
      }
      const bioLabelBtn = event.target.closest('button.bio-label-color-option');
      if (bioLabelBtn) {
        const labelColor = bioLabelBtn.getAttribute('data-bio-label-color');
        if (labelColor) {
          applyBioLabelColor(labelColor);
          highlightSelection('button.bio-label-color-option', 'data-bio-label-color', labelColor);
          syncColorWheel(sidebar.querySelector('input.bio-label-color-wheel'), labelColor);
        }
        return;
      }
      const bioValueBtn = event.target.closest('button.bio-value-color-option');
      if (bioValueBtn) {
        const valueColor = bioValueBtn.getAttribute('data-bio-value-color');
        if (valueColor) {
          applyBioValueColor(valueColor);
          highlightSelection('button.bio-value-color-option', 'data-bio-value-color', valueColor);
          syncColorWheel(sidebar.querySelector('input.bio-value-color-wheel'), valueColor);
        }
      }
    });

    sidebar.addEventListener('change', (event) => {
      if (event.target && event.target.matches('input[name="themeBgMode"]')) {
        const selectedMode = event.target.value;
        applyBackgroundImageMode(selectedMode);
      }
    });

    attachWheel(sidebar.querySelector('input.color-wheel'), (val) => applyThemeColor(val));
    attachWheel(sidebar.querySelector('input.bg-color-wheel'), (val) => applyBackgroundColor(val));
    attachWheel(sidebar.querySelector('input.bio-label-color-wheel'), (val) => applyBioLabelColor(val));
    attachWheel(sidebar.querySelector('input.bio-value-color-wheel'), (val) => applyBioValueColor(val));

    attachBackgroundImageUpload(sidebar.querySelector('#themeBgImageInput'), sidebar.querySelector('#themeBgImageRemoveBtn'), sidebar.querySelector('#themeBgImagePreview'));

    attachProfileMusicUpload(sidebar.querySelector('#themeMusicInput'), sidebar.querySelector('#themeMusicRemoveBtn'), sidebar.querySelector('#themeMusicStatus'));

    refreshPickerSelections();
    setDirty(false);
  }

  function attachProfileMusicUpload(fileInput, removeBtn, statusElement) {
    if (!fileInput || !removeBtn || !statusElement) {
      return;
    }

    // Show current music status
    function updateStatus() {
      if (state.profileMusic) {
        statusElement.textContent = 'Music file selected';
        statusElement.style.display = 'block';
        removeBtn.style.display = 'inline-block';
      } else {
        statusElement.textContent = 'No music file';
        statusElement.style.display = 'block';
        removeBtn.style.display = 'none';
      }
    }

    updateStatus();

    // Handle file selection
    fileInput.addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) {
        return;
      }

      // Validate file type
      const allowedTypes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/aac', 'audio/flac'];
      if (!allowedTypes.includes(file.type)) {
        alert('Please select a valid audio file (MP3, WAV, OGG, WebM, AAC, or FLAC)');
        fileInput.value = '';
        return;
      }

      // Upload file
      const formData = new FormData();
      formData.append('profileMusic', file);

      try {
        const response = await fetch('theme/upload_music.php', {
          method: 'POST',
          credentials: 'include',
          body: formData,
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || 'Upload failed');
        }

        const result = await response.json();
        if (result.success && result.musicPath) {
          applyProfileMusic(result.musicPath);
          updateStatus();
          initProfileMusic();
        } else {
          throw new Error(result.message || 'Upload failed');
        }
      } catch (error) {
        console.error('Music upload failed', error);
        alert('Failed to upload music: ' + error.message);
        fileInput.value = '';
      }
    });

    // Handle remove button
    removeBtn.addEventListener('click', () => {
      // Explicitly stop any playing music immediately
      if (profileAudioElement && !profileAudioElement.paused) {
        profileAudioElement.pause();
        profileAudioElement.currentTime = 0;
      }
      profileAudioElement.src = '';
      
      // Clear all music data
      applyProfileMusic(null);
      fileInput.value = '';
      updateStatus();
      
      // Clear from sessionStorage and stop playback
      try {
        sessionStorage.removeItem('profileMusic:current');
        sessionStorage.removeItem('profileMusic:userId');
        sessionStorage.removeItem('profileMusic:viewingUserId');
        sessionStorage.removeItem('profileMusic:time');
        sessionStorage.removeItem('profileMusic:wasSet');
      } catch (error) {
        console.warn('Could not clear music from sessionStorage:', error);
      }
      
      // Reinitialize to ensure clean state
      initProfileMusic();
    });
  }

  function attachWheel(wheel, onInput) {
    if (!wheel || typeof onInput !== 'function') {
      return;
    }
    try {
      if (wheel.classList.contains('bg-color-wheel')) {
        wheel.value = state.backgroundColor;
      } else if (wheel.classList.contains('bio-label-color-wheel')) {
        wheel.value = state.bioLabelColor;
      } else if (wheel.classList.contains('bio-value-color-wheel')) {
        wheel.value = state.bioValueColor;
      } else {
        wheel.value = state.themeColor;
      }
    } catch (error) {
      /* ignore invalid assignments */
    }

    wheel.addEventListener('input', (event) => {
      const val = event.target.value;
      if (!val) {
        return;
      }
      onInput(val);
      wheel.classList.add('active');
    });

    wheel.addEventListener('change', () => hidePanelSoon(pickerPanelRef));
  }

  function hidePanelSoon(panel) {
    if (!panel) {
      return;
    }
    setTimeout(() => panel.classList.remove('visible'), 300);
  }

  function highlightSelection(selector, attr, value) {
    if (!pickerPanelRef) {
      return;
    }
    const buttons = pickerPanelRef.querySelectorAll(selector);
    buttons.forEach((btn) => {
      const attrVal = btn.getAttribute(attr);
      if (attrVal && attrVal.toLowerCase() === String(value).toLowerCase()) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  function syncColorWheel(wheel, value) {
    if (!wheel || !value) {
      return;
    }
    try {
      wheel.value = value;
      wheel.classList.add('active');
    } catch (error) {
      /* ignore invalid assignments */
    }
  }

  function refreshPickerSelections() {
    if (!pickerPanelRef) {
      return;
    }
    highlightSelection('button.theme-color-option', 'data-color', state.themeColor);
    highlightSelection('button.bg-color-option', 'data-bg-color', state.backgroundColor);
    highlightSelection('button.bio-label-color-option', 'data-bio-label-color', state.bioLabelColor);
    highlightSelection('button.bio-value-color-option', 'data-bio-value-color', state.bioValueColor);

    syncColorWheel(pickerPanelRef.querySelector('input.color-wheel'), state.themeColor);
    syncColorWheel(pickerPanelRef.querySelector('input.bg-color-wheel'), state.backgroundColor);
    syncColorWheel(pickerPanelRef.querySelector('input.bio-label-color-wheel'), state.bioLabelColor);
    syncColorWheel(pickerPanelRef.querySelector('input.bio-value-color-wheel'), state.bioValueColor);

    // Update background image preview
    const previewContainer = pickerPanelRef.querySelector('#themeBgImagePreview');
    const removeBtn = pickerPanelRef.querySelector('#themeBgImageRemoveBtn');
    if (previewContainer && removeBtn) {
      if (state.backgroundImage) {
        previewContainer.style.backgroundImage = `url("${state.backgroundImage}")`;
        previewContainer.style.display = 'block';
        removeBtn.style.display = 'inline-block';
      } else {
        previewContainer.style.backgroundImage = 'none';
        previewContainer.style.display = 'none';
        removeBtn.style.display = 'none';
      }
    }
    const bgModeInputs = pickerPanelRef.querySelectorAll('input[name="themeBgMode"]');
    bgModeInputs.forEach((input) => {
      input.checked = input.value === state.backgroundImageMode;
    });

    // Update music status
    const musicStatus = pickerPanelRef.querySelector('#themeMusicStatus');
    const musicRemoveBtn = pickerPanelRef.querySelector('#themeMusicRemoveBtn');
    if (musicStatus && musicRemoveBtn) {
      if (state.profileMusic) {
        musicStatus.textContent = 'Music file selected';
        musicStatus.style.display = 'block';
        musicRemoveBtn.style.display = 'inline-block';
      } else {
        musicStatus.textContent = 'No music file';
        musicStatus.style.display = 'block';
        musicRemoveBtn.style.display = 'none';
      }
    }
  }
})();
