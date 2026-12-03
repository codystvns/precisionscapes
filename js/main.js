// Precision Scapes LLC — site behavior
// DEMO NOTE: this is a demo build. The quote form below is intentionally
// stubbed — it never sends a real text, email, or network request. It only
// shows a success confirmation so the site can be reviewed end-to-end
// before Jacob has his own domain/hosting and real notifications wired up.

document.addEventListener('DOMContentLoaded', function () {

  /* ---------- Season toggle (lights <-> lawn theme) ---------- */
  var root = document.documentElement;
  var seasonBtn = document.getElementById('seasonToggle');

  function applySeason(theme) {
    root.setAttribute('data-theme', theme);
    if (seasonBtn) {
      seasonBtn.textContent = theme === 'lawn' ? '🌱 Lawn Mode' : '❄️ Lights Mode';
    }
    try { localStorage.setItem('ps-theme', theme); } catch (e) { /* ignore */ }
  }

  var savedTheme = null;
  try { savedTheme = localStorage.getItem('ps-theme'); } catch (e) { /* ignore */ }
  if (savedTheme === 'lawn' || savedTheme === 'lights') {
    applySeason(savedTheme);
  }

  if (seasonBtn) {
    seasonBtn.addEventListener('click', function () {
      var current = root.getAttribute('data-theme') || 'lights';
      applySeason(current === 'lawn' ? 'lights' : 'lawn');
    });
  }

  /* ---------- Mobile hamburger (simple nav reveal) ---------- */
  var hamburger = document.getElementById('hamburgerBtn');
  var navLinks = document.querySelector('.nav-links');
  if (hamburger && navLinks) {
    hamburger.addEventListener('click', function () {
      var isOpen = navLinks.style.display === 'flex';
      if (isOpen) {
        navLinks.style.display = '';
      } else {
        navLinks.style.display = 'flex';
        navLinks.style.position = 'absolute';
        navLinks.style.top = '100%';
        navLinks.style.left = '0';
        navLinks.style.right = '0';
        navLinks.style.flexDirection = 'column';
        navLinks.style.background = 'var(--bg-elevated)';
        navLinks.style.borderBottom = '1px solid var(--border)';
        navLinks.style.padding = '18px 24px';
        navLinks.style.gap = '16px';
      }
    });
  }

  /* ---------- Gallery filters ---------- */
  var filterBtns = document.querySelectorAll('.filter-btn');
  var photoItems = document.querySelectorAll('#photoGrid .photo-item');
  if (filterBtns.length && photoItems.length) {
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var filter = btn.getAttribute('data-filter');
        photoItems.forEach(function (item) {
          var cat = item.getAttribute('data-category');
          item.style.display = (filter === 'all' || cat === filter) ? '' : 'none';
        });
      });
    });
  }

  /* ---------- Radio pills (quote form service type) ---------- */
  var serviceTypeGroup = document.getElementById('serviceTypeGroup');
  var lawnFields = document.getElementById('lawnFields');
  var lightsFields = document.getElementById('lightsFields');

  function updateConditionalFields(value) {
    if (!lawnFields || !lightsFields) return;
    var showLawn = (value === 'lawn' || value === 'both');
    var showLights = (value === 'lights' || value === 'both');
    lawnFields.classList.toggle('visible', showLawn);
    lightsFields.classList.toggle('visible', showLights);
  }

  if (serviceTypeGroup) {
    var pills = serviceTypeGroup.querySelectorAll('.radio-pill');
    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        pills.forEach(function (p) { p.classList.remove('checked'); });
        pill.classList.add('checked');
        var input = pill.querySelector('input');
        if (input) input.checked = true;
        updateConditionalFields(pill.getAttribute('data-value'));
      });
    });
  }

  /* ---------- Fake file upload preview (no files ever leave the browser) ---------- */
  var uploadZone = document.getElementById('uploadZone');
  var fileInput = document.getElementById('fileInput');
  var uploadPreview = document.getElementById('uploadPreview');

  function renderFilePreviews(fileList) {
    if (!uploadPreview) return;
    uploadPreview.innerHTML = '';
    Array.prototype.forEach.call(fileList, function (file) {
      var thumb = document.createElement('div');
      thumb.className = 'thumb';
      if (file.type && file.type.indexOf('image') === 0) {
        var img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.alt = file.name;
        thumb.appendChild(img);
      } else {
        thumb.style.display = 'flex';
        thumb.style.alignItems = 'center';
        thumb.style.justifyContent = 'center';
        thumb.style.fontSize = '11px';
        thumb.style.padding = '4px';
        thumb.style.textAlign = 'center';
        thumb.style.color = 'var(--text-muted)';
        thumb.textContent = file.name.length > 14 ? file.name.slice(0, 12) + '…' : file.name;
      }
      uploadPreview.appendChild(thumb);
    });
  }

  if (uploadZone && fileInput) {
    uploadZone.addEventListener('click', function () { fileInput.click(); });
    uploadZone.addEventListener('dragover', function (e) {
      e.preventDefault();
      uploadZone.classList.add('dragover');
    });
    uploadZone.addEventListener('dragleave', function () {
      uploadZone.classList.remove('dragover');
    });
    uploadZone.addEventListener('drop', function (e) {
      e.preventDefault();
      uploadZone.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        fileInput.files = e.dataTransfer.files;
        renderFilePreviews(e.dataTransfer.files);
      }
    });
    fileInput.addEventListener('change', function () {
      renderFilePreviews(fileInput.files);
    });
  }

  /* ---------- Quote form: demo-mode stubbed submit ----------
     IMPORTANT: this intentionally does NOT send any network request,
     email, or text message. It only validates basic required fields
     and swaps the form out for a confirmation message, so the demo
     site can be reviewed safely without contacting Jacob for real. */
  var quoteForm = document.getElementById('quoteForm');
  var confirmBox = document.getElementById('confirmBox');

  if (quoteForm && confirmBox) {
    quoteForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!quoteForm.checkValidity()) {
        quoteForm.reportValidity();
        return;
      }
      quoteForm.style.display = 'none';
      confirmBox.classList.add('visible');
    });
  }

});
