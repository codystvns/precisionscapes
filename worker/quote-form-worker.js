/**
 * Precision Scapes — quote form backend.
 *
 * Receives the quote form submission (multipart/form-data, including any
 * optional photos/video), and emails it straight to Jacob's real inbox using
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
const FROM_ADDRESS = "quotes@precisionscapes.biz";

const MAX_FILES = 4;
const MAX_FILE_BYTES = 1.5 * 1024 * 1024; // 1.5MB per file
const MAX_TOTAL_BYTES = 3 * 1024 * 1024; // keep the whole message safely under the 5MB cap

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

function buildEmailBody(form, fileCount) {
  const fullName = stripControlChars(form.get("fullName")) || "(not provided)";
  const serviceType = stripControlChars(form.get("serviceType")) || "(not specified)";

  let body = "New quote request from the website\n";
  body += "==========================================\n\n";
  body += fieldLine("Name", form.get("fullName"));
  body += fieldLine("Phone", form.get("phone"));
  body += fieldLine("Email", form.get("email"));
  body += fieldLine("Address", form.get("address"));
  body += fieldLine("Interested in", form.get("serviceType"));
  body += fieldLine("Interested in financing", form.get("financing") === "yes" ? "Yes" : "");

  if (serviceType === "lights" || serviceType === "permanent" || serviceType === "both") {
    body += "\n-- Lights details --\n";
    if (serviceType !== "lights") body += fieldLine("Permanent lights system", form.get("permanentPackage"));
    body += fieldLine("Property type", form.get("lightsPropertyType"));
    body += fieldLine("Home height", form.get("lightsStories"));
    body += fieldLine("Roofline material", form.get("lightsRoofType"));
    body += fieldLine("Approx. roofline length", form.get("lightsRooflineLength"));
    body += fieldLine("Areas to light", form.get("lightsAreas"));
    body += fieldLine("Color/style preference", form.get("lightsColorStyle"));
    body += fieldLine("Budget range", form.get("lightsBudget"));
  }

  body += fieldLine("\nHow they heard about us", form.get("hearAbout"));
  body += fieldLine("Referred by", form.get("referredBy"));
  const details = (form.get("details") || "").toString().trim();
  if (details) {
    body += `\nDetails:\n${details}\n`;
  }
  body += fileCount
    ? `\n${fileCount} photo(s)/video(s) attached to this email.\n`
    : "\nNo photos attached.\n";
  body += "\n---\nSent automatically from the Precision Scapes website quote form.\n";

  return { body, subject: `New Quote Request — ${String(fullName).trim()} (${String(serviceType).trim()})` };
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
    const address = (form.get("address") || "").toString().trim();
    if (!fullName || !phone || !address) {
      return json({ ok: false, error: "Missing required fields" }, 400, origin);
    }

    const rawFiles = form.getAll("photos").filter((f) => f && typeof f === "object" && "arrayBuffer" in f && f.size > 0);
    if (rawFiles.length > MAX_FILES) {
      return json({ ok: false, error: `Please attach ${MAX_FILES} files or fewer.` }, 400, origin);
    }
    let total = 0;
    for (const f of rawFiles) {
      if (f.size > MAX_FILE_BYTES) {
        return json({ ok: false, error: `"${f.name}" is too large. Please keep each file under 1.5MB.` }, 400, origin);
      }
      total += f.size;
    }
    if (total > MAX_TOTAL_BYTES) {
      return json({ ok: false, error: "Those files are too large all together. Please attach fewer or smaller files." }, 400, origin);
    }

    const attachments = [];
    for (const f of rawFiles) {
      const safeName = (f.name || "attachment").replace(/[^A-Za-z0-9._-]/g, "_");
      attachments.push({
        filename: safeName,
        content: await f.arrayBuffer(),
        type: f.type || "application/octet-stream",
        disposition: "attachment",
      });
    }

    const { body, subject } = buildEmailBody(form, rawFiles.length);

    try {
      await env.QUOTE_EMAIL.send({
        to: TO_ADDRESS,
        from: FROM_ADDRESS,
        subject,
        text: body,
        attachments: attachments.length ? attachments : undefined,
      });
    } catch (e) {
      return json({ ok: false, error: "Could not send the email: " + (e && e.message ? e.message : String(e)) }, 502, origin);
    }

    return json({ ok: true }, 200, origin);
  },
};
