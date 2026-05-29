// ============================================================================
// THEME LOADER - Shared across all pages
// ============================================================================

if (!window.THEME_COLORS) {
  window.THEME_COLORS = {
    blue: '#2b7ddb',
    purple: '#8b5cf6',
    pink: '#ec4899'
  };
}

if (!window.BACKGROUND_COLORS) {
  window.BACKGROUND_COLORS = {
    white: '#cfcfcf09',
    lightGray: '#f5f5f5',
    dark: '#0d0d0d'
  };
}

if (!window.BIO_LABEL_COLORS) {
  window.BIO_LABEL_COLORS = {
    gray: '#d3d3d3',
    blue: '#2b7ddb',
    purple: '#8b5cf6'
  };
}

if (!window.BIO_VALUE_COLORS) {
  window.BIO_VALUE_COLORS = {
    black: '#6e6e6e',
    darkGray: '#333333',
    blue: '#1a5490'
  };
}

function applyThemeColor(color) {
  document.documentElement.style.setProperty('--theme-color', color);
  localStorage.setItem('themeColor', color);
}

function applyBackgroundColor(color) {
  document.body.style.backgroundColor = color;
  localStorage.setItem('backgroundColor', color);
}

function applyBioLabelColor(color) {
  document.documentElement.style.setProperty('--bio-label-color', color);
  localStorage.setItem('bioLabelColor', color);
}

function applyBioValueColor(color) {
  document.documentElement.style.setProperty('--bio-value-color', color);
  localStorage.setItem('bioValueColor', color);
}

function loadSavedTheme() {
  const savedColor = localStorage.getItem('themeColor');
  if (savedColor) {
    applyThemeColor(savedColor); //applies the theme color  
  } else {
    applyThemeColor(THEME_COLORS.blue); // Default
  }
  
  const savedBgColor = localStorage.getItem('backgroundColor');
  if (savedBgColor) {
    applyBackgroundColor(savedBgColor);
  } else {
    applyBackgroundColor(BACKGROUND_COLORS.white); // Default
  }
  
  const savedBioLabelColor = localStorage.getItem('bioLabelColor');
  if (savedBioLabelColor) {
    applyBioLabelColor(savedBioLabelColor);
  } else {
    applyBioLabelColor(BIO_LABEL_COLORS.gray); // Default
  }
  
  const savedBioValueColor = localStorage.getItem('bioValueColor');
  if (savedBioValueColor) {
    applyBioValueColor(savedBioValueColor);
  } else {
    applyBioValueColor(BIO_VALUE_COLORS.black); // Default
  }
}

// Initialize theme on page load
loadSavedTheme();

function initThemeCustomization() { //creates the theme customization button
  try {
    var path = (window.location && window.location.pathname || '').toLowerCase();
    var isDashboard = path.indexOf('/dashboard.php') !== -1;
    if (!isDashboard) return;
  } catch (_) {
    return;
  }

  if (document.getElementById('themeCustomizerBtn')) return;

  const themeBtn = document.createElement('button');
  themeBtn.id = 'themeCustomizerBtn';
  themeBtn.className = 'theme-customizer-button';
  themeBtn.innerHTML = '🎨';
  themeBtn.setAttribute('aria-label', 'Customize theme');
  themeBtn.title = 'Customize theme';

  const pickerPanel = document.createElement('div');
  pickerPanel.id = 'themePickerPanel';
  pickerPanel.className = 'theme-picker-panel';
  pickerPanel.innerHTML = `
    <div class="theme-picker-header">Customize Theme</div>
    
    <div class="theme-section">
      <div class="theme-section-title">Theme Color</div>
      <div class="theme-color-options">
        <button class="theme-color-option" data-color="${THEME_COLORS.blue}" style="background-color: ${THEME_COLORS.blue}" title="Blue"></button>
        <button class="theme-color-option" data-color="${THEME_COLORS.pink}" style="background-color: ${THEME_COLORS.pink}" title="Pink"></button>
        <button class="theme-color-option" data-color="${THEME_COLORS.purple}" style="background-color: ${THEME_COLORS.purple}" title="Purple"></button>
        <input type="color" class="theme-color-option color-wheel" title="Custom" aria-label="Custom color picker" />
      </div>
    </div>
    
    <div class="theme-section">
      <div class="theme-section-title">Background Color</div>
      <div class="theme-color-options">
        <button class="theme-color-option bg-color-option" data-bg-color="${BACKGROUND_COLORS.white}" style="background-color: ${BACKGROUND_COLORS.white}; border: 2px solid #e9e9e9ff;" title="White"></button>
        <button class="theme-color-option bg-color-option" data-bg-color="${BACKGROUND_COLORS.lightGray}" style="background-color: ${BACKGROUND_COLORS.lightGray}" title="Light Gray"></button>
        <button class="theme-color-option bg-color-option" data-bg-color="${BACKGROUND_COLORS.dark}" style="background-color: ${BACKGROUND_COLORS.dark}" title="Dark"></button>
        <input type="color" class="theme-color-option bg-color-option color-wheel bg-color-wheel" title="Custom Background" aria-label="Custom background color picker" />
      </div>
    </div>
    
    <div class="theme-section">
      <div class="theme-section-title">Bio Label Color</div>
      <div class="theme-color-options">
        <button class="theme-color-option bio-label-color-option" data-bio-label-color="${BIO_LABEL_COLORS.gray}" style="background-color: ${BIO_LABEL_COLORS.gray}" title="Gray"></button>
        <button class="theme-color-option bio-label-color-option" data-bio-label-color="${BIO_LABEL_COLORS.blue}" style="background-color: ${BIO_LABEL_COLORS.blue}" title="Blue"></button>
        <button class="theme-color-option bio-label-color-option" data-bio-label-color="${BIO_LABEL_COLORS.purple}" style="background-color: ${BIO_LABEL_COLORS.purple}" title="Purple"></button>
        <input type="color" class="theme-color-option bio-label-color-option color-wheel bio-label-color-wheel" title="Custom Label" aria-label="Custom bio label color picker" />
      </div>
    </div>
    
    <div class="theme-section">
      <div class="theme-section-title">Bio Value Color</div>
      <div class="theme-color-options">
        <button class="theme-color-option bio-value-color-option" data-bio-value-color="${BIO_VALUE_COLORS.black}" style="background-color: ${BIO_VALUE_COLORS.black}" title="Black"></button>
        <button class="theme-color-option bio-value-color-option" data-bio-value-color="${BIO_VALUE_COLORS.darkGray}" style="background-color: ${BIO_VALUE_COLORS.darkGray}" title="Dark Gray"></button>
        <button class="theme-color-option bio-value-color-option" data-bio-value-color="${BIO_VALUE_COLORS.blue}" style="background-color: ${BIO_VALUE_COLORS.blue}" title="Blue"></button>
        <input type="color" class="theme-color-option bio-value-color-option color-wheel bio-value-color-wheel" title="Custom Value" aria-label="Custom bio value color picker" />
      </div>
    </div>
  `;

  document.body.appendChild(themeBtn);
  document.body.appendChild(pickerPanel);

  
  themeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    pickerPanel.classList.toggle('visible');
  });

  // Handle preset color selection
  pickerPanel.addEventListener('click', (e) => {
    const colorBtn = e.target.closest('button.theme-color-option');
    if (colorBtn) {
      const selectedColor = colorBtn.getAttribute('data-color');
      if (!selectedColor) return;
      applyThemeColor(selectedColor);
      
      // Update active state
      pickerPanel.querySelectorAll('.theme-color-option').forEach(btn => {
        btn.classList.remove('active');
      });
      colorBtn.classList.add('active');
      const wheel = pickerPanel.querySelector('input.color-wheel');
      if (wheel) wheel.value = selectedColor;
      
      // close panel after selection
      setTimeout(() => {
        pickerPanel.classList.remove('visible');
      }, 300);
    }
  });

  // handle custom color wheel changes
  const colorWheel = pickerPanel.querySelector('input.color-wheel');
  if (colorWheel) {
    // Initialize wheel with current or default color
    const initColor = localStorage.getItem('themeColor') || THEME_COLORS.blue;
    try { colorWheel.value = initColor; } catch(_) {}
    colorWheel.addEventListener('input', (e) => {
      const val = e.target.value;
      if (!val) return;
      applyThemeColor(val);
      pickerPanel.querySelectorAll('.theme-color-option').forEach(btn => btn.classList.remove('active'));
      colorWheel.classList.add('active');
    });
    colorWheel.addEventListener('change', () => {
      // close after choosing a color
      setTimeout(() => pickerPanel.classList.remove('visible'), 150);
    });
  }

  // Handle background color preset selection
  pickerPanel.addEventListener('click', (e) => {
    const bgBtn = e.target.closest('button.bg-color-option');
    if (bgBtn) {
      const selectedBgColor = bgBtn.getAttribute('data-bg-color');
      if (!selectedBgColor) return;
      applyBackgroundColor(selectedBgColor);
      
      // Update active state
      pickerPanel.querySelectorAll('.bg-color-option').forEach(btn => {
        btn.classList.remove('active');
      });
      bgBtn.classList.add('active');
      const bgWheel = pickerPanel.querySelector('input.bg-color-wheel');
      if (bgWheel) bgWheel.value = selectedBgColor;
      
      // Close panel after selection
      setTimeout(() => {
        pickerPanel.classList.remove('visible');
      }, 300);
    }
  });

  // Handle custom background color wheel changes
  const bgColorWheel = pickerPanel.querySelector('input.bg-color-wheel');
  if (bgColorWheel) {
    // Initialize wheel with current or default background color
    const initBgColor = localStorage.getItem('backgroundColor') || BACKGROUND_COLORS.white;
    try { bgColorWheel.value = initBgColor; } catch(_) {}
    bgColorWheel.addEventListener('input', (e) => {
      const val = e.target.value;
      if (!val) return;
      applyBackgroundColor(val);
      pickerPanel.querySelectorAll('.bg-color-option').forEach(btn => btn.classList.remove('active'));
      bgColorWheel.classList.add('active');
    });
    bgColorWheel.addEventListener('change', () => {
      // Close after choosing a color
      setTimeout(() => pickerPanel.classList.remove('visible'), 150);
    });
  }

  // Handle bio label color preset selection
  pickerPanel.addEventListener('click', (e) => {
    const bioLabelBtn = e.target.closest('button.bio-label-color-option');
    if (bioLabelBtn) {
      const selectedBioLabelColor = bioLabelBtn.getAttribute('data-bio-label-color');
      if (!selectedBioLabelColor) return;
      applyBioLabelColor(selectedBioLabelColor);
      
      // Update active state
      pickerPanel.querySelectorAll('.bio-label-color-option').forEach(btn => {
        btn.classList.remove('active');
      });
      bioLabelBtn.classList.add('active');
      const bioLabelWheel = pickerPanel.querySelector('input.bio-label-color-wheel');
      if (bioLabelWheel) bioLabelWheel.value = selectedBioLabelColor;
      
      // Close panel after selection
      setTimeout(() => {
        pickerPanel.classList.remove('visible');
      }, 300);
    }
  });

  // Handle custom bio label color wheel changes
  const bioLabelColorWheel = pickerPanel.querySelector('input.bio-label-color-wheel');
  if (bioLabelColorWheel) {
    // Initialize wheel with current or default bio label color
    const initBioLabelColor = localStorage.getItem('bioLabelColor') || BIO_LABEL_COLORS.gray;
    try { bioLabelColorWheel.value = initBioLabelColor; } catch(_) {}
    bioLabelColorWheel.addEventListener('input', (e) => {
      const val = e.target.value;
      if (!val) return;
      applyBioLabelColor(val);
      pickerPanel.querySelectorAll('.bio-label-color-option').forEach(btn => btn.classList.remove('active'));
      bioLabelColorWheel.classList.add('active');
    });
    bioLabelColorWheel.addEventListener('change', () => {
      // Close after choosing a color
      setTimeout(() => pickerPanel.classList.remove('visible'), 150);
    });
  }

  
  pickerPanel.addEventListener('click', (e) => {
    const bioValueBtn = e.target.closest('button.bio-value-color-option');
    if (bioValueBtn) {
      const selectedBioValueColor = bioValueBtn.getAttribute('data-bio-value-color');
      if (!selectedBioValueColor) return;
      applyBioValueColor(selectedBioValueColor);
      
    
      pickerPanel.querySelectorAll('.bio-value-color-option').forEach(btn => {
        btn.classList.remove('active');
      });
      bioValueBtn.classList.add('active');
      const bioValueWheel = pickerPanel.querySelector('input.bio-value-color-wheel');
      if (bioValueWheel) bioValueWheel.value = selectedBioValueColor;
      
     
      setTimeout(() => {
        pickerPanel.classList.remove('visible');
      }, 300);
    }
  });

 
  const bioValueColorWheel = pickerPanel.querySelector('input.bio-value-color-wheel');
  if (bioValueColorWheel) {
    // Initialize wheel with current or default bio value color
    const initBioValueColor = localStorage.getItem('bioValueColor') || BIO_VALUE_COLORS.black;
    try { bioValueColorWheel.value = initBioValueColor; } catch(_) {}
    bioValueColorWheel.addEventListener('input', (e) => {
      const val = e.target.value;
      if (!val) return;
      applyBioValueColor(val);
      pickerPanel.querySelectorAll('.bio-value-color-option').forEach(btn => btn.classList.remove('active'));
      bioValueColorWheel.classList.add('active');
    });
    bioValueColorWheel.addEventListener('change', () => {
      // Close after choosing a color
      setTimeout(() => pickerPanel.classList.remove('visible'), 150);
    });
  }

  // Close panel when clicking outside
  document.addEventListener('click', (e) => {
    if (!pickerPanel.contains(e.target) && e.target !== themeBtn) {
      pickerPanel.classList.remove('visible');
    }
  });

  // Set initial active color
  const currentColor = localStorage.getItem('themeColor') || THEME_COLORS.blue;
  let activeBtn = pickerPanel.querySelector(`[data-color="${currentColor}"]`);
  if (activeBtn) {
    activeBtn.classList.add('active');
  } else {
    const wheel = pickerPanel.querySelector('input.color-wheel');
    if (wheel) {
      try { wheel.value = currentColor; } catch(_) {}
      wheel.classList.add('active');
    }
  }

  const currentBgColor = localStorage.getItem('backgroundColor') || BACKGROUND_COLORS.white;
  let activeBgBtn = pickerPanel.querySelector(`[data-bg-color="${currentBgColor}"]`);
  if (activeBgBtn) {
    activeBgBtn.classList.add('active');
  } else {
    const bgWheel = pickerPanel.querySelector('input.bg-color-wheel');
    if (bgWheel) {
      try { bgWheel.value = currentBgColor; } catch(_) {}
      bgWheel.classList.add('active');
    }
  }


  const currentBioLabelColor = localStorage.getItem('bioLabelColor') || BIO_LABEL_COLORS.gray;
  let activeBioLabelBtn = pickerPanel.querySelector(`[data-bio-label-color="${currentBioLabelColor}"]`);
  if (activeBioLabelBtn) {
    activeBioLabelBtn.classList.add('active');
  } else {
    const bioLabelWheel = pickerPanel.querySelector('input.bio-label-color-wheel');
    if (bioLabelWheel) {
      try { bioLabelWheel.value = currentBioLabelColor; } catch(_) {}
      bioLabelWheel.classList.add('active');
    }
  }


  const currentBioValueColor = localStorage.getItem('bioValueColor') || BIO_VALUE_COLORS.black;
  let activeBioValueBtn = pickerPanel.querySelector(`[data-bio-value-color="${currentBioValueColor}"]`);
  if (activeBioValueBtn) {
    activeBioValueBtn.classList.add('active');
  } else {
    const bioValueWheel = pickerPanel.querySelector('input.bio-value-color-wheel');
    if (bioValueWheel) {
      try { bioValueWheel.value = currentBioValueColor; } catch(_) {}
      bioValueWheel.classList.add('active');
    }
  }
}


if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initThemeCustomization);
} else {
  initThemeCustomization();
}
