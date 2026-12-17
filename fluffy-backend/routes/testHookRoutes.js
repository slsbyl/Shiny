import express from 'express';
import { devOutbox } from '../services/emailService.js';
import { AppError } from '../utils/AppError.js';

/**
 * Local-demo helpers for automated tests (mounted only when config.testHooks is on, never in production).
 * GET /outbox?to=<email> answers with the newest email "sent" to that address: its subject, the
 * 6-digit code if it has one, the password-reset token if it is a reset email, and its button labels.
 */
const router = express.Router();

router.get('/outbox', (req, res) => {
  const to = String(req.query.to || '').trim().toLowerCase();
  if (!to) throw new AppError(400, 'Give the address as ?to=');
  const mail = [...devOutbox].reverse().find((entry) => entry.to.toLowerCase() === to);
  if (!mail) throw new AppError(404, 'No email was sent to that address.');
  const resetToken = /\/reset-password\/([a-f0-9]{64})/.exec(mail.html || '')?.[1] ?? null;
  const unsubscribe = /\/unsubscribe\?u=([a-f0-9]{24})&(?:amp;)?t=([a-f0-9]{40})/.exec(mail.html || '');
  res.json({
    status: 'success',
    data: {
      to: mail.to,
      subject: mail.subject,
      code: mail.meta?.code ?? null,
      resetToken,
      unsubscribe: unsubscribe ? { u: unsubscribe[1], t: unsubscribe[2] } : null,
      buttons: [...(mail.html || '').matchAll(/<a href="[^"]*" style="display:inline-block; padding:14px 34px;[^"]*">([^<]+)<\/a>/g)].map((m) => m[1]),
      at: mail.at,
    },
  });
});

export default router;
