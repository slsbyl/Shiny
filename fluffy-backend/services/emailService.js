import { Resend } from 'resend';
import { config, isProduction } from '../config/env.js';
import { escapeHtml } from '../utils/html.js';

/*
 * Every email Shiny sends: the branded layout, the templates, and delivery.
 * Layouts use tables and inline styles because email apps (Gmail, Outlook) ignore most CSS.
 */

const BRAND = { pink: '#ECAFB7', rose: '#D4567A', blush: '#F8E1E4', cream: '#FBF4E4', paper: '#FFFBFA', ink: '#2C191E', muted: '#8A7378', line: '#F1D9DC' };
const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;
const FONT = "'Segoe UI', Tahoma, Arial, sans-serif";

export const SOCIAL_LINKS = {
  Instagram: 'https://www.instagram.com/shiny248711',
  Facebook: 'https://www.facebook.com/share/1GMRqtgQoy/',
  TikTok: 'https://www.tiktok.com/@shiny248711',
};

const logoUrl = () => `${config.frontendUrl}/email/shiny-logo.png`;
const money = (value) => `${Number(value).toLocaleString('en-US')} ج.م`;
export const orderNumber = (order) => String(order._id).slice(-6).toUpperCase();

function button(href, label) {
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:28px auto;">
      <tr><td style="background:${BRAND.ink}; border-radius:999px;">
        <a href="${escapeHtml(href)}" style="display:inline-block; padding:14px 34px; font-family:${FONT}; font-size:14px; font-weight:bold; color:#ffffff; text-decoration:none; letter-spacing:1px;">${escapeHtml(label)}</a>
      </td></tr>
    </table>`;
}

/**
 * The branded frame around every email.
 * `preheader` is the grey preview line inboxes show next to the subject; `unsubscribeUrl` adds the opt-out link.
 */
function layout({ preheader = '', heading, body, unsubscribeUrl }) {
  const socials = Object.entries(SOCIAL_LINKS)
    .map(([name, url]) => `<a href="${url}" style="color:${BRAND.ink}; text-decoration:none; margin:0 8px; font-size:12px; font-weight:bold;">${name}</a>`)
    .join('<span style="color:' + BRAND.pink + ';">•</span>');
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0; padding:0; background:${BRAND.cream};">
  <div style="display:none; max-height:0; overflow:hidden; opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.cream};">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px; background:${BRAND.paper}; border-radius:18px; overflow:hidden; box-shadow:0 6px 24px rgba(44,25,30,0.08);">
        <tr><td align="center" style="padding:30px 24px 18px; background:${BRAND.cream}; border-bottom:3px solid ${BRAND.pink};">
          <a href="${escapeHtml(config.frontendUrl)}"><img src="${logoUrl()}" width="150" alt="Shiny" style="display:block; width:150px; max-width:60%; height:auto; border:0;"></a>
          <p style="margin:10px 0 0; font-family:${FONT}; font-size:10px; letter-spacing:4px; color:${BRAND.muted};">MODESTY, MADE BEAUTIFUL</p>
        </td></tr>
        <tr><td dir="rtl" style="padding:32px 34px 10px; font-family:${FONT}; color:${BRAND.ink}; text-align:right;">
          <h1 style="margin:0 0 14px; font-size:22px; line-height:1.4; font-weight:bold;">${escapeHtml(heading)}</h1>
          ${body}
        </td></tr>
        <tr><td align="center" style="padding:20px 24px 26px; font-family:${FONT}; border-top:1px solid ${BRAND.line};">
          <p style="margin:0 0 10px;">${socials}</p>
          <p style="margin:0; font-size:11px; color:${BRAND.muted};">&copy; ${new Date().getFullYear()} Shiny. All rights reserved.</p>
          ${
            unsubscribeUrl
              ? `<p style="margin:10px 0 0; font-size:11px; color:${BRAND.muted};">لا تريدين رسائل عن القطع الجديدة؟ <a href="${escapeHtml(unsubscribeUrl)}" style="color:${BRAND.muted};">إلغاء الاشتراك</a></p>`
              : ''
          }
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

const paragraph = (html) => `<p style="margin:0 0 14px; font-size:15px; line-height:1.8;">${html}</p>`;
const note = (html) => `<p style="margin:0 0 14px; font-size:12px; line-height:1.7; color:${BRAND.muted};">${html}</p>`;

function colorCell(color) {
  if (!color) return '-';
  if (HEX_COLOR.test(color)) {
    return `<span style="display:inline-block;width:12px;height:12px;background:${color};border-radius:50%;border:1px solid #ccc;vertical-align:middle;"></span>`;
  }
  return escapeHtml(color);
}

// ---------- Templates ----------

const CODE_PURPOSE = {
  signup: { subject: 'كود تفعيل حسابك في Shiny', heading: 'أهلاً بيكي في Shiny', line: 'استخدمي الكود ده لتفعيل حسابك:' },
  order: { subject: 'كود تأكيد طلبك من Shiny', heading: 'خطوة أخيرة لتأكيد طلبك', line: 'استخدمي الكود ده لتأكيد طلبك:' },
};

/** A one-time code (sign-up or order confirmation). */
export function renderVerificationCode({ name, code, purpose, minutes }) {
  const copy = CODE_PURPOSE[purpose];
  const digits = String(code)
    .split('')
    .map((d) => `<td style="width:44px; height:54px; background:#ffffff; border:2px solid ${BRAND.pink}; border-radius:12px; font-family:${FONT}; font-size:26px; font-weight:bold; color:${BRAND.ink}; text-align:center;">${d}</td><td style="width:6px;"></td>`)
    .join('');
  return {
    subject: copy.subject,
    html: layout({
      preheader: `${copy.line} ${code}`,
      heading: copy.heading,
      body: `
        ${paragraph(`مرحباً ${escapeHtml(name || '')}،`)}
        ${paragraph(copy.line)}
        <table role="presentation" dir="ltr" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:22px auto 24px;"><tr>${digits}</tr></table>
        ${note(`الكود صالح لمدة ${minutes} دقائق ويُستخدم مرة واحدة فقط. لا تشاركيه مع أي شخص، فريق Shiny لن يطلبه منك أبداً.`)}
        ${note('إذا لم تطلبي هذا الكود، تجاهلي الرسالة.')}`,
    }),
    text: `${copy.line} ${code}\nالكود صالح لمدة ${minutes} دقائق.`,
  };
}

export function renderOrderConfirmation(order) {
  const rows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 0; border-bottom:1px solid ${BRAND.line}; font-size:14px;">
          <strong>${escapeHtml(item.productName)}</strong><br>
          <span style="font-size:12px; color:${BRAND.muted};">اللون: ${colorCell(item.color)} &nbsp;·&nbsp; المقاس: ${escapeHtml(item.size || '-')} &nbsp;·&nbsp; الكمية: ${Number(item.quantity)}</span>
        </td>
        <td style="padding:12px 0; border-bottom:1px solid ${BRAND.line}; font-size:14px; text-align:left; white-space:nowrap;"><strong>${money(Number(item.price) * Number(item.quantity))}</strong></td>
      </tr>`,
    )
    .join('');
  const total = (label, value, big) =>
    `<tr><td style="padding:4px 0; font-size:${big ? 17 : 14}px;">${big ? `<strong>${label}</strong>` : label}</td><td style="padding:4px 0; text-align:left; font-size:${big ? 17 : 14}px;">${big ? `<strong>${value}</strong>` : value}</td></tr>`;

  return {
    subject: `تم تأكيد طلبك #${orderNumber(order)} من Shiny`,
    html: layout({
      preheader: `طلبك #${orderNumber(order)} وصلنا وجاري تجهيزه.`,
      heading: `شكراً ${order.customerName}، طلبك وصلنا 💗`,
      body: `
        ${paragraph('استلمنا طلبك وهنبدأ نجهزه. هنبعتلك رسالة مع كل تحديث.')}
        ${note(`رقم الطلب: <strong style="color:${BRAND.ink};">#${orderNumber(order)}</strong>`)}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px;">${rows}</table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${total('قيمة المنتجات', money(order.subtotal))}
          ${total('الشحن', Number(order.shippingFee) ? money(order.shippingFee) : 'مجاني')}
          ${total('الإجمالي', money(order.totalAmount), true)}
        </table>
        <div style="margin:20px 0 6px; padding:14px 16px; background:#ffffff; border:1px solid ${BRAND.line}; border-radius:12px;">
          <p style="margin:0 0 4px; font-size:12px; color:${BRAND.muted};">التوصيل إلى</p>
          <p style="margin:0; font-size:14px; line-height:1.7;">${escapeHtml(order.address || '')}<br>${escapeHtml(order.governorate || '')}</p>
        </div>
        ${button(`${config.frontendUrl}/account`, 'تابعي طلبك')}`,
    }),
  };
}

export function renderOrderStatus(order, statusLabel) {
  return {
    subject: `تحديث على طلبك #${orderNumber(order)} من Shiny`,
    html: layout({
      preheader: `حالة طلبك الآن: ${order.status}`,
      heading: `مرحباً ${order.customerName}،`,
      body: `
        ${paragraph(`فيه تحديث على طلبك رقم <strong>#${orderNumber(order)}</strong>:`)}
        <p style="margin:20px auto; padding:14px; max-width:260px; text-align:center; background:${BRAND.blush}; border-radius:999px; font-size:18px; font-weight:bold;">${escapeHtml(order.status)}${statusLabel ? ` <span dir="ltr" style="font-size:12px; color:${BRAND.muted};">(${escapeHtml(statusLabel)})</span>` : ''}</p>
        ${button(`${config.frontendUrl}/account`, 'عرض طلباتي')}`,
    }),
  };
}

export function renderPasswordReset(name, resetUrl) {
  return {
    subject: 'إعادة تعيين كلمة المرور - Shiny',
    html: layout({
      preheader: 'رابط إعادة تعيين كلمة المرور صالح لمدة 10 دقائق.',
      heading: 'إعادة تعيين كلمة المرور',
      body: `
        ${paragraph(`مرحباً ${escapeHtml(name)}،`)}
        ${paragraph('اضغطي على الزر لاختيار كلمة مرور جديدة. الرابط صالح لمدة 10 دقائق فقط.')}
        ${button(resetUrl, 'كلمة مرور جديدة')}
        ${note('إذا لم تطلبي ذلك، تجاهلي هذه الرسالة وكلمة المرور الحالية ستظل كما هي.')}`,
    }),
  };
}

/** "New in" announcement for one product. */
export function renderNewProduct({ name, product, productUrl, imageUrl, unsubscribeUrl }) {
  const onSale = Number(product.compareAtPrice) > Number(product.price);
  return {
    subject: `وصل جديد في Shiny: ${product.name} ✨`,
    html: layout({
      preheader: `${product.name} — ${money(product.price)}. اكتشفيها قبل ما تخلص.`,
      heading: 'وصل جديد ✨',
      unsubscribeUrl,
      body: `
        ${paragraph(`مرحباً ${escapeHtml(name || '')}، نزلت قطعة جديدة وحبينا تكوني أول من يعرف:`)}
        <a href="${escapeHtml(productUrl)}" style="display:block; text-decoration:none; color:${BRAND.ink};">
          ${imageUrl ? `<img src="${escapeHtml(imageUrl)}" width="492" alt="${escapeHtml(product.name)}" style="display:block; width:100%; max-width:492px; height:auto; border-radius:14px; border:0; margin:6px 0 16px;">` : ''}
          <p style="margin:0 0 6px; font-size:19px; font-weight:bold;">${escapeHtml(product.name)}</p>
          <p style="margin:0 0 10px; font-size:16px;">
            <strong style="color:${onSale ? BRAND.rose : BRAND.ink};">${money(product.price)}</strong>
            ${onSale ? `&nbsp;<span style="color:${BRAND.muted}; text-decoration:line-through; font-size:14px;">${money(product.compareAtPrice)}</span>` : ''}
          </p>
        </a>
        ${product.description ? note(escapeHtml(product.description.slice(0, 220))) : ''}
        ${button(productUrl, 'اكتشفيها الآن')}`,
    }),
  };
}

// ---------- Delivery ----------

function parseSender(value) {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(value);
  return match ? { name: match[1] || 'Shiny', email: match[2] } : { name: 'Shiny', email: value.trim() };
}

/** Without a provider (local demo and tests) emails land here instead, so codes can still be read. */
export const devOutbox = [];

async function sendWithBrevo({ to, subject, html, text, headers }) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': config.brevoApiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: parseSender(config.emailFrom), to: [{ email: to }], subject, htmlContent: html, textContent: text, headers }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const error = new Error(`Brevo answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
    error.status = response.status;
    throw error;
  }
}

async function sendWithResend({ to, subject, html, text, headers }) {
  const { error } = await new Resend(config.resendApiKey).emails.send({ from: config.emailFrom, to, subject, html, text, headers });
  if (error) throw new Error(error.message);
}

export const emailConfigured = () => Boolean(config.brevoApiKey || config.resendApiKey);

/**
 * Sends one email over HTTPS (works on hosts that block SMTP ports). Never throws: returns true when
 * the provider accepted it. `meta` is kept with outbox entries for local testing only.
 */
export async function sendEmail({ to, subject, html, text, headers, meta }) {
  if (!emailConfigured()) {
    if (isProduction) {
      console.error(`[email] No email provider configured (set BREVO_API_KEY); "${subject}" was not sent.`);
      return false;
    }
    devOutbox.push({ to, subject, html, meta, at: new Date() });
    if (devOutbox.length > 100) devOutbox.shift();
    console.info(`[email] (local, not sent) to ${to}: ${subject}${meta?.code ? ` — code ${meta.code}` : ''}`);
    return true;
  }
  try {
    if (config.brevoApiKey) await sendWithBrevo({ to, subject, html, text, headers });
    else await sendWithResend({ to, subject, html, text, headers });
    return true;
  } catch (err) {
    console.error(`[email] Failed to send "${subject}":`, err.message);
    return false;
  }
}
