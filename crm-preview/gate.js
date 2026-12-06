// Simple client-side gate so no one stumbles onto this test workspace by
// accident. This is NOT real security: the page's HTML/JS is still public,
// and anyone who reads this file can see the password. It only stops a
// casual visitor (or a search engine, a shared link, etc.) from landing on
// real-looking (but fake) CRM data without meaning to.
(function () {
  var KEY = "ps-crm-auth";
  var USER = "admin";
  var PASS = "Testing2026";

  if (sessionStorage.getItem(KEY) === "1") {
    document.documentElement.style.visibility = "";
    return;
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.documentElement.style.visibility = "";
    var overlay = document.createElement("div");
    overlay.id = "auth-gate";
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:99999;background:#152820;" +
      "display:flex;align-items:center;justify-content:center;" +
      "font-family:system-ui,-apple-system,sans-serif;padding:16px;box-sizing:border-box";
    overlay.innerHTML =
      '<form id="auth-form" style="background:#fff;color:#1b2620;padding:28px;border-radius:14px;' +
      'width:min(320px,100%);display:grid;gap:12px;box-shadow:0 18px 60px rgba(0,0,0,.35)">' +
      '<h2 style="margin:0;font-size:1.25rem;letter-spacing:-.03em">Precision Scapes &mdash; test workspace</h2>' +
      '<p style="margin:0;color:#526159;font-size:14px">Sign in to view this prototype.</p>' +
      '<input name="user" placeholder="Username" autocomplete="username" required ' +
      'style="padding:10px;border:1px solid #bfcbbf;border-radius:7px;font:inherit">' +
      '<input name="pass" type="password" placeholder="Password" autocomplete="current-password" required ' +
      'style="padding:10px;border:1px solid #bfcbbf;border-radius:7px;font:inherit">' +
      '<p id="auth-error" role="alert" style="color:#963326;font-size:14px;margin:0;min-height:1.2em"></p>' +
      '<button style="background:#28583d;color:#fff;border:0;border-radius:8px;padding:11px;' +
      'font-weight:650;font:inherit;cursor:pointer">Sign in</button></form>';
    document.body.innerHTML = "";
    document.body.appendChild(overlay);
    document.getElementById("auth-form").addEventListener("submit", function (event) {
      event.preventDefault();
      var user = this.user.value.trim();
      var pass = this.pass.value;
      if (user === USER && pass === PASS) {
        sessionStorage.setItem(KEY, "1");
        location.reload();
      } else {
        document.getElementById("auth-error").textContent = "Incorrect username or password.";
        this.pass.value = "";
        this.pass.focus();
      }
    });
    document.querySelector('[name="user"]').focus();
  });
})();
