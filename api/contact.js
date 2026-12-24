const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const MAX_TRACKED_IPS = 500;
const DEFAULT_TO_EMAIL = "shubham.gaur7116@gmail.com";
const ALLOWED_CHANNELS = new Set(["X", "Telegram", "WhatsApp"]);

function buildChannelDeepLink(channel, handle) {
  if (!channel || !handle) return null;
  const trimmed = handle.trim();

  if (channel === "X") {
    const cleaned = trimmed
      .replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "")
      .replace(/^@+/, "")
      .split(/[/?#\s]/)[0];
    if (/^[A-Za-z0-9_]{1,30}$/.test(cleaned)) {
      return `https://x.com/${cleaned}`;
    }
    return null;
  }

  if (channel === "Telegram") {
    const cleaned = trimmed
      .replace(/^https?:\/\/(www\.)?t\.me\//i, "")
      .replace(/^@+/, "")
      .split(/[/?#\s]/)[0];
    if (/^[A-Za-z0-9_]{3,64}$/.test(cleaned)) {
      return `https://t.me/${cleaned}`;
    }
    return null;
  }

  if (channel === "WhatsApp") {
    const digits = trimmed.replace(/[^\d]/g, "");
    if (/^\d{7,15}$/.test(digits)) {
      return `https://wa.me/${digits}`;
    }
    return null;
  }

  return null;
}

const ipBuckets = new Map();

function sanitizeHeaderField(value, maxLength) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\r\n\0]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function sanitizeMessageBody(value, maxLength) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\0/g, "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, maxLength);
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getClientIp(req) {
  const realIp = req.headers?.["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim().slice(0, 64);
  }
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(ip, nowMs) {
  if (ipBuckets.size > MAX_TRACKED_IPS) {
    for (const [key, timestamps] of ipBuckets.entries()) {
      const active = timestamps.filter((t) => nowMs - t < RATE_WINDOW_MS);
      if (active.length === 0) {
        ipBuckets.delete(key);
      } else {
        ipBuckets.set(key, active);
      }
    }
    if (ipBuckets.size > MAX_TRACKED_IPS) {
      const oldestKey = ipBuckets.keys().next().value;
      if (oldestKey) ipBuckets.delete(oldestKey);
    }
  }

  const prev = ipBuckets.get(ip) || [];
  const active = prev.filter((t) => nowMs - t < RATE_WINDOW_MS);
  if (active.length >= RATE_MAX_REQUESTS) {
    ipBuckets.set(ip, active);
    return false;
  }
  active.push(nowMs);
  ipBuckets.set(ip, active);
  return true;
}

function parseBody(rawBody) {
  if (!rawBody) return null;
  if (typeof rawBody === "object") return rawBody;
  if (typeof rawBody === "string") {
    try {
      return JSON.parse(rawBody);
    } catch {
      return null;
    }
  }
  return null;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      ok: false,
      code: "METHOD_NOT_ALLOWED",
      error: "Use POST to submit a message.",
    });
  }

  const payload = parseBody(req.body);
  if (!payload || typeof payload !== "object") {
    return res.status(400).json({
      ok: false,
      code: "INVALID_JSON",
      error: "Request payload must be valid JSON.",
    });
  }

  // Honeypot trap for automated spam bots
  if (typeof payload._hp === "string" && payload._hp.trim().length > 0) {
    return res.status(200).json({ ok: true });
  }

  const name = sanitizeHeaderField(payload.name, 100);
  const message = sanitizeMessageBody(payload.message, 3000);
  const rawChannel = sanitizeHeaderField(payload.channel, 24);
  const channel = ALLOWED_CHANNELS.has(rawChannel) ? rawChannel : "";
  const handle = sanitizeHeaderField(payload.handle, 140);
  const contact =
    sanitizeHeaderField(payload.contact, 160) ||
    (channel && handle ? `${channel}: ${handle}` : "");

  if (!name) {
    return res.status(400).json({
      ok: false,
      code: "INVALID_NAME",
      error: "Enter your name before sending.",
    });
  }
  if (!message) {
    return res.status(400).json({
      ok: false,
      code: "INVALID_MESSAGE",
      error: "Enter what you want to talk about.",
    });
  }
  if (contact.length < 2) {
    return res.status(400).json({
      ok: false,
      code: "INVALID_CONTACT",
      error: "Select X, Telegram, or WhatsApp and enter your handle.",
    });
  }

  const clientIp = getClientIp(req);
  const nowMs = Date.now();
  if (!checkRateLimit(clientIp, nowMs)) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({
      ok: false,
      code: "RATE_LIMITED",
      error: "Too many messages sent recently. Wait a minute and try again.",
    });
  }

  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const smtpUser = process.env.SMTP_USER?.trim();
  const rawPass = process.env.SMTP_PASS?.trim();
  const smtpPass =
    rawPass && smtpHost.toLowerCase().includes("gmail.com")
      ? rawPass.replace(/\s+/g, "")
      : rawPass;
  const rawPort = Number.parseInt(process.env.SMTP_PORT || "465", 10);
  const smtpPort = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;
  const toEmail =
    sanitizeHeaderField(process.env.CONTACT_TO_EMAIL || "", 160) ||
    DEFAULT_TO_EMAIL;
  const fromAddress =
    sanitizeHeaderField(process.env.SMTP_FROM || "", 160) || smtpUser;

  if (!smtpUser || !smtpPass) {
    return res.status(503).json({
      ok: false,
      code: "SMTP_UNCONFIGURED",
      error: "Direct delivery is offline right now. Use Open in Mail below.",
    });
  }

  const sentAtIso = new Date(nowMs).toISOString();
  const deepLink = buildChannelDeepLink(channel, handle || contact);

  const textContent = [
    `New iMessage from gaurshubham.com`,
    ``,
    `From: ${name}`,
    `Platform / Handle: ${contact}`,
    ...(deepLink ? [`Direct Link: ${deepLink}`] : []),
    `Timestamp (UTC): ${sentAtIso}`,
    ``,
    `Message:`,
    message,
  ].join("\n");

  const htmlContent = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f0f0e;background:#ffffff;border:1px solid #efeee9;border-radius:16px;">
      <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#64645e;margin-bottom:16px;">
        iMessage via gaurshubham.com
      </div>
      <div style="margin-bottom:14px;">
        <div style="font-size:12px;color:#71716a;">Name</div>
        <div style="font-size:15px;font-weight:600;">${escapeHtml(name)}</div>
      </div>
      <div style="margin-bottom:16px;">
        <div style="font-size:12px;color:#71716a;">Reply Handle (${escapeHtml(channel || "Contact")})</div>
        <div style="font-size:15px;font-weight:500;">${escapeHtml(handle || contact)}</div>
        ${
          deepLink
            ? `<div style="margin-top:6px;"><a href="${escapeHtml(deepLink)}" style="display:inline-block;font-size:12px;font-weight:600;color:#007aff;text-decoration:none;">Open ${escapeHtml(channel)} chat &rarr;</a></div>`
            : ""
        }
      </div>
      <div style="margin-bottom:18px;">
        <div style="font-size:12px;color:#71716a;margin-bottom:6px;">Message</div>
        <div style="background:#007aff;color:#ffffff;padding:11px 15px;border-radius:18px;display:inline-block;font-size:15px;line-height:1.45;white-space:pre-wrap;">${escapeHtml(message)}</div>
      </div>
      <div style="font-size:11px;color:#71716a;border-top:1px solid #efeee9;padding-top:10px;">
        Sent ${escapeHtml(sentAtIso)}
      </div>
    </div>
  `.trim();

  try {
    const { createTransport } = await import("nodemailer");
    const transporter = createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });

    await transporter.sendMail({
      from: `"${name.replace(/"/g, "")} via gaurshubham.com" <${fromAddress}>`,
      to: toEmail,
      subject: `iMessage from ${name} (${contact}): ${message.slice(0, 48)}${message.length > 48 ? "..." : ""}`,
      text: textContent,
      html: htmlContent,
    });

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "contact_smtp_error",
        code: err?.code || "UNKNOWN",
        responseCode: err?.responseCode || null,
        timestamp: sentAtIso,
      }),
    );
    return res.status(502).json({
      ok: false,
      code: "SMTP_DELIVERY_FAILED",
      error: "Could not deliver message via SMTP. Retry or open in Mail.",
    });
  }
};
