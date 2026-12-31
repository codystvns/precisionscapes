/**
 * The Light Boss — quote form backend.
 *
 * Receives the quote form submission (name, phone, service), and emails it
 * straight to Jacob's real inbox using
 * Cloudflare's Email Service Workers binding (env.QUOTE_EMAIL). No third
 * party ever touches the data — Cloudflare sends it directly, and nothing
 * is stored anywhere.
 *
 * Deployed via the Cloudflare dashboard as the "precisionscapes-quote-form"
 * Worker, reachable at https://precisionscapes-quote-form.codystvns.workers.dev
 * This file is kept in the repo as the source of truth; the dashboard copy
 * is what's actually live and should be kept in sync with this file.
 */

// Sites allowed to send quotes here. thelightboss.com is the main address;
// precisionscapes.biz stays on the list while it redirects there.
const ALLOWED_ORIGINS = [
  "https://thelightboss.com",
  "https://www.thelightboss.com",
  "https://precisionscapes.biz",
  "https://www.precisionscapes.biz",
];
const TO_ADDRESS = "jplatano33@gmail.com"; // Jacob's real inbox
const FROM_ADDRESS = "quotes@thelightboss.com";

// Form values -> what Jacob reads in the email.
const SERVICE_LABELS = {
  landscape: "Landscape lighting",
  permanent: "Permanent lighting",
  lights: "Seasonal holiday lighting",
  other: "Other",
};

function corsHeaders(requestOrigin) {
  const origin = ALLOWED_ORIGINS.includes(requestOrigin) ? requestOrigin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": origin,
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

function json(data, status, requestOrigin) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders(requestOrigin)),
  });
}

// Strips CR/LF (and other control chars) so a submitted value can never
// inject extra header lines into the outgoing email (e.g. a fake Bcc:).
function stripControlChars(value) {
  return (value || "").toString().replace(/[\r\n\x00-\x08\x0b\x0c\x0e-\x1f]/g, " ").trim();
}

// Verifies a Cloudflare Turnstile token with Cloudflare's siteverify API.
// Returns true only if Cloudflare confirms the token is valid and was
// issued for this request's remote IP.
async function verifyTurnstile(token, remoteip, secret) {
  if (!secret || !token) return false;
  const body = new URLSearchParams();
  body.append("secret", secret);
  body.append("response", token);
  if (remoteip) body.append("remoteip", remoteip);

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
    });
    const data = await res.json();
    return data && data.success === true;
  } catch (e) {
    return false;
  }
}

function fieldLine(label, value) {
  const v = stripControlChars(value);
  return v ? `${label}: ${v}\n` : "";
}

function buildEmailBody(form) {
  const fullName = stripControlChars(form.get("fullName"));
  const service = SERVICE_LABELS[stripControlChars(form.get("serviceType"))] || "(not specified)";

  let body = "New quote request from the website\n";
  body += "==========================================\n\n";
  body += fieldLine("Name", fullName);
  body += fieldLine("Phone", form.get("phone"));
  body += fieldLine("Interested in", service);
  body += "\n---\nSent automatically from The Light Boss website quote form.\n";

  return { body, subject: `New Quote Request — ${fullName} (${service})` };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(origin) });
    }
    if (request.method !== "POST") {
      return json({ ok: false, error: "Method not allowed" }, 405, origin);
    }

    let form;
    try {
      form = await request.formData();
    } catch (e) {
      return json({ ok: false, error: "Could not read form data" }, 400, origin);
    }

    // Honeypot — real visitors never fill this hidden field in.
    if ((form.get("website") || "").toString().trim() !== "") {
      return json({ ok: true }, 200, origin);
    }

    // Turnstile — rejects submissions that didn't come through a real
    // browser session on the real site (e.g. a script POSTing directly
    // to this Worker's URL).
    const turnstileToken = (form.get("cf-turnstile-response") || "").toString();
    const remoteIp = request.headers.get("CF-Connecting-IP") || "";
    const turnstileOk = await verifyTurnstile(turnstileToken, remoteIp, env.TURNSTILE_SECRET_KEY);
    if (!turnstileOk) {
      return json({ ok: false, error: "Please complete the verification check and try again." }, 400, origin);
    }

    const fullName = (form.get("fullName") || "").toString().trim();
    const phone = (form.get("phone") || "").toString().trim();
    if (!fullName || !phone) {
      return json({ ok: false, error: "Missing required fields" }, 400, origin);
    }

    const { body, subject } = buildEmailBody(form);

    try {
      await env.QUOTE_EMAIL.send({
        to: TO_ADDRESS,
        from: FROM_ADDRESS,
        subject,
        text: body,
      });
    } catch (e) {
      return json({ ok: false, error: "Could not send the email: " + (e && e.message ? e.message : String(e)) }, 502, origin);
    }

    return json({ ok: true }, 200, origin);
  },
};
