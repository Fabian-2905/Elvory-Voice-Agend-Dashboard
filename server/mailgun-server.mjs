import "dotenv/config";
import express from "express";
import cors from "cors";
import crypto from "node:crypto";
import Mailgun from "mailgun.js";
import formData from "form-data";
import Airtable from "airtable";

const MAILGUN_API_KEY = process.env.MAILGUN_API_KEY;
const MAILGUN_DOMAIN = process.env.MAILGUN_DOMAIN;
const MAILGUN_FROM_EMAIL =
  process.env.MAILGUN_FROM_EMAIL || `Elvory Dashboard <no-reply@${MAILGUN_DOMAIN}>`;
const PORT = Number(process.env.MAILGUN_SERVER_PORT || 4000);
const ALLOWED_ORIGIN = process.env.MAILGUN_ALLOWED_ORIGIN || "*";
const FRONTEND_BASE_URL = process.env.FRONTEND_BASE_URL || "http://localhost:5173";

const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY;
const AIRTABLE_RESETS_BASE_ID =
  process.env.AIRTABLE_RESETS_BASE_ID || process.env.AIRTABLE_BASE_ID;
const AIRTABLE_PASSWORD_RESETS_TABLE =
  process.env.AIRTABLE_PASSWORD_RESETS_TABLE || process.env.AIRTABLE_PasswordResets_TABLE;

if (!MAILGUN_API_KEY || !MAILGUN_DOMAIN) {
  console.error("Missing MAILGUN_API_KEY or MAILGUN_DOMAIN in environment variables.");
  process.exit(1);
}

if (!AIRTABLE_API_KEY || !AIRTABLE_RESETS_BASE_ID || !AIRTABLE_PASSWORD_RESETS_TABLE) {
  console.error(
    "Missing Airtable configuration (AIRTABLE_API_KEY, AIRTABLE_RESETS_BASE_ID, AIRTABLE_PASSWORD_RESETS_TABLE).",
  );
  process.exit(1);
}

const mailgun = new Mailgun(formData);
const mg = mailgun.client({
  username: "api",
  key: MAILGUN_API_KEY,
});

const airtable = new Airtable({ apiKey: AIRTABLE_API_KEY });
const resetsTable = airtable.base(AIRTABLE_RESETS_BASE_ID)(AIRTABLE_PASSWORD_RESETS_TABLE);

const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN, credentials: false }));
app.use(express.json());

const buildResetUrl = (token, resetUrl) => {
  try {
    if (resetUrl) {
      const url = new URL(resetUrl);
      url.searchParams.set("token", token);
      return url.toString();
    }
  } catch (error) {
    console.warn("Invalid resetUrl provided, falling back to default.", error);
  }

  const fallback = new URL("/reset-password", FRONTEND_BASE_URL);
  fallback.searchParams.set("token", token);
  return fallback.toString();
};

const createResetRecord = async ({ email, token, customerName }) => {
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await resetsTable.create([
    {
      fields: {
        Email: email.toLowerCase(),
        Token: token,
        ExpiresAt: expiresAt,
        Used: false,
        CustomerName: customerName || "",
      },
    },
  ]);
  return { expiresAt };
};

const findResetRecordByToken = async (token) => {
  const normalizedToken = token.trim().toLowerCase();
  const records = await resetsTable
    .select({
      filterByFormula: `AND(LOWER({Token}) = '${normalizedToken}', {Used} = 0)`,
      maxRecords: 1,
    })
    .firstPage();

  const record = records[0];
  if (!record) {
    return null;
  }

  const expiresAt = record.fields.ExpiresAt ? new Date(record.fields.ExpiresAt) : null;
  if (!expiresAt || expiresAt.getTime() < Date.now()) {
    return null;
  }

  return record;
};

const markResetRecordUsed = async (recordId) => {
  await resetsTable.update([{ id: recordId, fields: { Used: true } }]);
};

const sendResetEmail = async ({ email, resetLink, customerName }) => {
  try {
    await mg.messages.create(MAILGUN_DOMAIN, {
      from: MAILGUN_FROM_EMAIL,
      to: email,
      subject: "Passwort zurücksetzen – Elvory Dashboard",
      text: [
        `Hallo ${customerName || "Elvory Kunde"},`,
        "",
        "Sie haben eine Zurücksetzung Ihres Passworts angefordert.",
        "Klicken Sie auf den folgenden Link, um ein neues Passwort zu setzen:",
        resetLink,
        "",
        "Dieser Link ist aus Sicherheitsgründen zeitlich begrenzt gültig.",
        "",
        "Falls Sie dies nicht angefordert haben, können Sie diese Nachricht ignorieren.",
        "",
        "— Elvory Voice Agent Dashboard",
      ].join("\n"),
      html: `
        <p>Hallo ${customerName || "Elvory Kunde"},</p>
        <p>Sie haben eine Zurücksetzung Ihres Passworts angefordert.</p>
        <p>
          <a href="${resetLink}" target="_blank" rel="noopener noreferrer">
            Passwort jetzt zurücksetzen
          </a>
        </p>
        <p>Dieser Link ist aus Sicherheitsgründen zeitlich begrenzt gültig.</p>
        <p>Falls Sie dies nicht angefordert haben, können Sie diese Nachricht ignorieren.</p>
        <p>— Elvory Voice Agent Dashboard</p>
      `,
    });
    return true;
  } catch (error) {
    console.error("Mailgun send error:", error);
    return false;
  }
};

app.post("/api/password-resets", async (req, res) => {
  const { email, customerName, resetUrl } = req.body || {};

  if (!email) {
    return res.status(400).json({ error: "Email ist erforderlich." });
  }

  try {
    const token = crypto.randomUUID();
    await createResetRecord({ email, token, customerName });
    const resetLink = buildResetUrl(token, resetUrl);
    const emailSent = await sendResetEmail({ email, resetLink, customerName });

    res.json({ resetLink, emailSent });
  } catch (error) {
    console.error("Failed to create password reset:", error);
    res.status(500).json({ error: "Passwort-Reset konnte nicht erstellt werden." });
  }
});

app.get("/api/password-resets/:token", async (req, res) => {
  try {
    const record = await findResetRecordByToken(req.params.token);
    if (!record) {
      return res.status(404).json({ error: "Token ungültig oder abgelaufen." });
    }

    res.json({ email: record.fields.Email });
  } catch (error) {
    console.error("Failed to fetch reset token:", error);
    res.status(500).json({ error: "Token konnte nicht geprüft werden." });
  }
});

app.post("/api/password-resets/:token/confirm", async (req, res) => {
  try {
    const record = await findResetRecordByToken(req.params.token);
    if (!record) {
      return res.status(404).json({ error: "Token ungültig oder abgelaufen." });
    }

    await markResetRecordUsed(record.id);
    res.json({ email: record.fields.Email });
  } catch (error) {
    console.error("Failed to confirm password reset:", error);
    res.status(500).json({ error: "Passwort-Reset konnte nicht abgeschlossen werden." });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    mailgunDomain: MAILGUN_DOMAIN,
    resetsBase: AIRTABLE_RESETS_BASE_ID,
    resetsTable: AIRTABLE_PASSWORD_RESETS_TABLE,
  });
});

app.listen(PORT, () => {
  console.log(`Mailgun reset server listening on http://localhost:${PORT}`);
});
