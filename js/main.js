// The Light Boss — site behavior
// The quote form below submits to a Cloudflare Worker
// (precisionscapes-quote-form) which emails the request straight to
// Jacob's inbox — no third party ever sees the data.

document.addEventListener('DOMContentLoaded', function () {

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

  /* ---------- Radio pills (quote form service type and permanent package) ---------- */
  var serviceTypeGroup = document.getElementById('serviceTypeGroup');
  var packageGroup = document.getElementById('packageGroup');
  var lightsFields = document.getElementById('lightsFields');
  var packageFields = document.getElementById('packageFields');
  var lightsSeasonNote = document.getElementById('lightsSeasonNote');

  function updateConditionalFields(value) {
    if (!lightsFields) return;
    lightsFields.classList.toggle('visible', value === 'lights' || value === 'permanent' || value === 'both');
    if (packageFields) packageFields.classList.toggle('visible', value === 'permanent' || value === 'both');
    // The Dec 15 booking cutoff only applies to Christmas lights.
    if (lightsSeasonNote) lightsSeasonNote.style.display = (value === 'permanent') ? 'none' : '';
  }

  // Makes a group of .radio-pill labels act as one radio choice.
  // Links like quote.html?service=permanent&package=signature pre-pick a pill.
  function bindPills(group, param, allowed, onPick) {
    if (!group) return;
    var pills = group.querySelectorAll('.radio-pill');
    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        pills.forEach(function (p) { p.classList.remove('checked'); });
        pill.classList.add('checked');
        var input = pill.querySelector('input');
        if (input) input.checked = true;
        if (onPick) onPick(pill.getAttribute('data-value'));
      });
    });
    var preset = new URLSearchParams(window.location.search).get(param);
    if (allowed.indexOf(preset) !== -1) {
      group.querySelector('.radio-pill[data-value="' + preset + '"]').click();
    }
  }

  bindPills(serviceTypeGroup, 'service', ['lights', 'permanent', 'landscape', 'both', 'other'], updateConditionalFields);
  bindPills(packageGroup, 'package', ['essential', 'signature', 'not-sure']);

  var financingBox = document.getElementById('financing');
  if (financingBox && new URLSearchParams(window.location.search).get('financing') === 'yes') {
    financingBox.checked = true;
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

  /* ---------- Quote form: real submission to the Cloudflare Worker ----------
     Posts the form as multipart/form-data (so photo/video attachments ride
     along) to the precisionscapes-quote-form Worker, which emails it
     straight to Jacob's inbox. No third party ever touches the data. */
  var QUOTE_ENDPOINT = 'https://precisionscapes-quote-form.codystvns.workers.dev';

  var quoteForm = document.getElementById('quoteForm');
  var confirmBox = document.getElementById('confirmBox');
  var quoteSubmitBtn = document.getElementById('quoteSubmitBtn');
  var quoteFormError = document.getElementById('quoteFormError');

  if (quoteForm && confirmBox) {
    quoteForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!quoteForm.checkValidity()) {
        quoteForm.reportValidity();
        return;
      }

      // Turnstile check — window.turnstile is only undefined if the script
      // failed to load (e.g. an ad/privacy blocker); don't block real
      // visitors in that case, just let the server-side check catch it.
      if (window.turnstile && !window.turnstile.getResponse()) {
        if (quoteFormError) {
          quoteFormError.textContent = 'Please complete the "I\'m not a robot" check above.';
          quoteFormError.style.display = 'block';
        }
        return;
      }

      if (quoteFormError) {
        quoteFormError.style.display = 'none';
        quoteFormError.textContent = '';
      }
      if (quoteSubmitBtn) {
        quoteSubmitBtn.disabled = true;
        quoteSubmitBtn.textContent = 'Sending…';
      }

      var formData = new FormData(quoteForm);

      fetch(QUOTE_ENDPOINT, {
        method: 'POST',
        body: formData,
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            return { ok: res.ok && data.ok, status: res.status, data: data };
          });
        })
        .then(function (result) {
          if (result.ok) {
            quoteForm.style.display = 'none';
            confirmBox.classList.add('visible');
            // Lead count for Google Analytics (via Tag Manager). Only the
            // service picked goes along, never the customer's details.
            var picked = quoteForm.querySelector('[name="serviceType"]:checked');
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push({ event: 'quote_submitted', service_type: picked ? picked.value : '' });
          } else {
            var message = (result.data && result.data.error)
              ? result.data.error
              : 'Something went wrong sending your request. Please try again, or call us at (956) 408-7975.';
            if (quoteFormError) {
              quoteFormError.textContent = message;
              quoteFormError.style.display = 'block';
            }
            if (quoteSubmitBtn) {
              quoteSubmitBtn.disabled = false;
              quoteSubmitBtn.textContent = 'Get My Free Estimate';
            }
            if (window.turnstile) {
              window.turnstile.reset();
            }
          }
        })
        .catch(function () {
          if (quoteFormError) {
            quoteFormError.textContent = 'We couldn\'t reach our server. Check your connection and try again, or call us at (956) 408-7975.';
            quoteFormError.style.display = 'block';
          }
          if (quoteSubmitBtn) {
            quoteSubmitBtn.disabled = false;
            quoteSubmitBtn.textContent = 'Get My Free Estimate';
          }
          if (window.turnstile) {
            window.turnstile.reset();
          }
        });
    });
  }

  /* ---------- Phone taps count as leads too (Google Analytics via Tag Manager) ---------- */
  document.addEventListener('click', function (e) {
    var link = e.target.closest ? e.target.closest('a[href^="tel:"]') : null;
    if (!link) return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'phone_click', page_path: location.pathname });
  });

  /* ---------- Lightbox (click any job photo to view full size) ---------- */
  var lightboxImages = document.querySelectorAll(
    '.photo-item img, .before-after img, .hero-photo img'
  );
  if (lightboxImages.length) {
    var overlay = document.createElement('div');
    overlay.className = 'lightbox-overlay';
    overlay.innerHTML =
      '<button type="button" class="lightbox-close" aria-label="Close">&times;</button>' +
      '<img src="" alt="">';
    document.body.appendChild(overlay);
    var overlayImg = overlay.querySelector('img');
    var overlayClose = overlay.querySelector('.lightbox-close');

    function openLightbox(src, alt) {
      overlayImg.src = src;
      overlayImg.alt = alt || '';
      overlay.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    }
    function closeLightbox() {
      overlay.classList.remove('is-open');
      document.body.style.overflow = '';
      overlayImg.src = '';
    }

    lightboxImages.forEach(function (img) {
      img.style.cursor = 'zoom-in';
      img.addEventListener('click', function () {
        openLightbox(img.currentSrc || img.src, img.alt);
      });
    });

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeLightbox();
    });
    overlayClose.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeLightbox();
    });
  }

});
