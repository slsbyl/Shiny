import { Resend } from 'resend';
import { config, isProduction } from '../config/env.js';
import { escapeHtml } from '../utils/html.js';
import { resizedImageUrl } from './imageService.js';

/*
 * Every email Shiny sends: the branded layout, the templates, and delivery.
 * Layouts use tables and inline styles because email apps (Gmail, Outlook) ignore most CSS.
 */

// Egg-white page, white cards, soft grey lines: no pink backgrounds. Rose is kept only for sale prices.
const BRAND = { rose: '#C2185B', page: '#FFFDF7', card: '#FFFFFF', ink: '#2C191E', muted: '#7A6E70', line: '#ECECEC', soft: '#F5F5F5' };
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
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:28px auto 8px;">
      <tr><td style="background:${BRAND.ink}; border-radius:999px;">
        <a href="${escapeHtml(href)}" style="display:inline-block; padding:14px 34px; font-family:${FONT}; font-size:14px; font-weight:bold; color:#ffffff; text-decoration:none; letter-spacing:1px;">${escapeHtml(label)}</a>
      </td></tr>
    </table>`;
}

/**
 * The branded frame around every email: logo on the egg-white page, the message on a white card.
 * `preheader` is the grey preview line inboxes show next to the subject; `unsubscribeUrl` adds the opt-out link.
 */
function layout({ preheader = '', heading, body, unsubscribeUrl }) {
  const socials = Object.entries(SOCIAL_LINKS)
    .map(([name, url]) => `<a href="${url}" style="color:${BRAND.ink}; text-decoration:none; margin:0 8px; font-size:12px; font-weight:bold;">${name}</a>`)
    .join(`<span style="color:${BRAND.muted};">·</span>`);
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0; padding:0; background:${BRAND.page};">
  <div style="display:none; max-height:0; overflow:hidden; opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.page};">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;">
        <tr><td align="center" style="padding:6px 24px 22px;">
          <a href="${escapeHtml(config.frontendUrl)}"><img src="${logoUrl()}" width="140" alt="Shiny" style="display:block; width:140px; max-width:55%; height:auto; border:0;"></a>
          <p style="margin:10px 0 0; font-family:${FONT}; font-size:10px; letter-spacing:4px; color:${BRAND.muted};">MODESTY, MADE BEAUTIFUL</p>
        </td></tr>
        <tr><td dir="rtl" style="padding:30px 30px 24px; background:${BRAND.card}; border:1px solid ${BRAND.line}; border-radius:16px; font-family:${FONT}; color:${BRAND.ink}; text-align:right;">
          <h1 style="margin:0 0 14px; font-size:22px; line-height:1.4; font-weight:bold;">${escapeHtml(heading)}</h1>
          ${body}
        </td></tr>
        <tr><td align="center" style="padding:22px 24px 10px; font-family:${FONT};">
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
    return `<span style="display:inline-block;width:12px;height:12px;background:${color};border-radius:50%;border:1px solid #cccccc;vertical-align:middle;"></span>`;
  }
  return escapeHtml(color);
}

/** A public photo address for an order line that email apps can load (they block inline data images). */
export function orderItemImageUrl(item) {
  const image = item.image || '';
  if (/^https:\/\//.test(image)) return resizedImageUrl(image, 240, 'jpg');
  if (image.startsWith('/')) return `${config.frontendUrl}${image}`;
  if (item.productId) return `${config.apiPublicUrl}/api/v1/products/${item.productId}/image`;
  return '';
}

/** The pieces of an order: photo, name, colour, size, quantity and line price. */
function itemsTable(items, { faded = false } = {}) {
  const rows = items
    .map((item) => {
      const src = orderItemImageUrl(item);
      const photo = src
        ? `<img src="${escapeHtml(src)}" width="72" height="90" alt="${escapeHtml(item.productName || '')}" style="display:block; width:72px; height:90px; object-fit:cover; border-radius:10px; border:0; background:${BRAND.soft};${faded ? ' opacity:0.6;' : ''}">`
        : `<div style="width:72px; height:90px; border-radius:10px; background:${BRAND.soft};"></div>`;
      return `
      <tr>
        <td width="72" style="padding:14px 0; border-bottom:1px solid ${BRAND.line}; vertical-align:top;">${photo}</td>
        <td style="padding:14px 14px; border-bottom:1px solid ${BRAND.line}; vertical-align:top; font-size:14px; line-height:1.7;">
          <strong style="font-size:15px;">${escapeHtml(item.productName)}</strong><br>
          <span style="font-size:12px; color:${BRAND.muted};">اللون: ${colorCell(item.color)} &nbsp;·&nbsp; المقاس: ${escapeHtml(item.size || '-')} &nbsp;·&nbsp; الكمية: ${Number(item.quantity)}</span>
        </td>
        <td style="padding:14px 0; border-bottom:1px solid ${BRAND.line}; vertical-align:top; font-size:14px; text-align:left; white-space:nowrap;"><strong>${money(Number(item.price) * Number(item.quantity))}</strong></td>
      </tr>`;
    })
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 14px;">${rows}</table>`;
}

function totalsTable(order, totalLabel = 'الإجمالي') {
  const line = (label, value, big) =>
    `<tr><td style="padding:4px 0; font-size:${big ? 17 : 14}px;">${big ? `<strong>${label}</strong>` : label}</td><td style="padding:4px 0; text-align:left; font-size:${big ? 17 : 14}px;">${big ? `<strong>${value}</strong>` : value}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    ${line('قيمة المنتجات', money(order.subtotal))}
    ${line('الشحن', Number(order.shippingFee) ? money(order.shippingFee) : 'مجاني')}
    ${line(totalLabel, money(order.totalAmount), true)}
  </table>`;
}

/** A small grey box with a label and a value (order number, address, payment). */
const infoBox = (label, valueHtml) =>
  `<td style="padding:12px 14px; background:${BRAND.soft}; border-radius:12px; vertical-align:top;">
     <p style="margin:0 0 4px; font-size:11px; color:${BRAND.muted};">${label}</p>
     <p style="margin:0; font-size:14px; line-height:1.6; font-weight:bold;">${valueHtml}</p>
   </td>`;

function orderInfo(order) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 8px;"><tr>
    ${infoBox('رقم الطلب', `#${orderNumber(order)}`)}
    <td style="width:10px;"></td>
    ${infoBox('طريقة الدفع', 'كاش عند الاستلام')}
  </tr></table>`;
}

const statusPill = (text) =>
  `<p style="margin:18px auto; padding:12px 18px; max-width:280px; text-align:center; background:${BRAND.soft}; border:1px solid ${BRAND.line}; border-radius:999px; font-size:17px; font-weight:bold;">${text}</p>`;

// ---------- Templates ----------

const CODE_PURPOSE = {
  signup: { subject: 'كود تفعيل حسابك في Shiny', heading: 'أهلاً بيكي في Shiny', line: 'استخدمي الكود ده لتفعيل حسابك:' },
};

/** The one-time sign-up code. */
export function renderVerificationCode({ name, code, purpose, minutes }) {
  const copy = CODE_PURPOSE[purpose];
  const digits = String(code)
    .split('')
    .map((d) => `<td style="width:44px; height:54px; background:#ffffff; border:1.5px solid #D5D5D5; border-radius:12px; font-family:${FONT}; font-size:26px; font-weight:bold; color:${BRAND.ink}; text-align:center;">${d}</td><td style="width:6px;"></td>`)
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

const itemsText = (order) =>
  order.items.map((i) => `- ${i.productName} (${i.size || '-'}) x${Number(i.quantity)}: ${money(Number(i.price) * Number(i.quantity))}`).join('\n');

/** Sent as soon as the customer has confirmed their details and the order exists. */
export function renderOrderConfirmation(order, { cancelMinutes = 60 } = {}) {
  return {
    subject: `تم تأكيد طلبك #${orderNumber(order)} من Shiny`,
    html: layout({
      preheader: `طلبك #${orderNumber(order)} اتأكد وهنبدأ نجهزه. الإجمالي ${money(order.totalAmount)}.`,
      heading: `شكراً ${order.customerName}، طلبك اتأكد ✓`,
      body: `
        ${paragraph('استلمنا طلبك وهنبدأ نجهزه. هنبعتلك رسالة مع كل تحديث لحد ما يوصلك.')}
        ${orderInfo(order)}
        ${itemsTable(order.items)}
        ${totalsTable(order)}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 6px;"><tr>
          ${infoBox('التوصيل إلى', `${escapeHtml(order.address || '')}<br><span style="font-weight:normal;">${escapeHtml(order.governorate || '')}</span>`)}
        </tr></table>
        ${orderAction(order)}
        ${note(`غيرتي رأيك؟ تقدري تلغي الطلب خلال ${cancelMinutes} دقيقة من زرار «Cancel order» في صفحة السلة، على نفس الجهاز اللي طلبتي منه، وهيوصلك إيميل بالإلغاء.`)}`,
    }),
    text: `تم تأكيد طلبك #${orderNumber(order)}\n${itemsText(order)}\nالإجمالي: ${money(order.totalAmount)} (كاش عند الاستلام)`,
  };
}

/**
 * The order emails have no tracking page to send a guest to (a guest has no password), so:
 * a guest is invited to create an account with the same email, where this order will be waiting;
 * a customer with an account is sent back to the shop.
 */
function orderAction(order) {
  if (order.user) return button(config.frontendUrl, 'كمّلي تسوقك');
  return `${button(`${config.frontendUrl}/signup`, 'اعملي حساب')}
        ${note('اعملي حساب بنفس الإيميل ده، وهتلاقي الطلب ده وكل طلباتك في حسابك.')}`;
}

/** Sent when an order is cancelled, by the customer or by the shop. */
export function renderOrderCancelled(order, { byStaff = false } = {}) {
  return {
    subject: `تم إلغاء طلبك #${orderNumber(order)} من Shiny`,
    html: layout({
      preheader: `طلبك #${orderNumber(order)} اتلغى، ومش مطلوب منك تدفعي أي حاجة.`,
      heading: `تم إلغاء طلبك #${orderNumber(order)}`,
      body: `
        ${paragraph(`مرحباً ${escapeHtml(order.customerName || '')}،`)}
        ${paragraph(byStaff
          ? 'فريق Shiny لغى طلبك. لو عندك أي سؤال، كلمينا على صفحاتنا وهنساعدك.'
          : 'طلبك اتلغى زي ما طلبتي.')}
        ${statusPill('ملغي <span dir="ltr" style="font-size:12px; color:' + BRAND.muted + '; font-weight:normal;">(Cancelled)</span>')}
        ${note('الطلب مش هيتشحن، ومش مطلوب منك تدفعي أي حاجة. القطع دي:')}
        ${itemsTable(order.items, { faded: true })}
        ${totalsTable(order, 'إجمالي الطلب الملغي')}
        ${button(config.frontendUrl, 'تسوقي من جديد')}`,
    }),
    text: `تم إلغاء طلبك #${orderNumber(order)}\n${itemsText(order)}\nمش مطلوب منك تدفعي أي حاجة.`,
  };
}

const STATUS_LINES = {
  Pending: 'طلبك مستني التجهيز.',
  'Being prepared': 'بنجهز طلبك دلوقتي.',
  Shipped: 'طلبك خرج للشحن وفي الطريق ليكي.',
  Delivered: 'طلبك اتسلم. نتمنى القطع تعجبك!',
};

export function renderOrderStatus(order, statusLabel) {
  return {
    subject: `تحديث على طلبك #${orderNumber(order)} من Shiny`,
    html: layout({
      preheader: `حالة طلبك الآن: ${order.status}`,
      heading: `مرحباً ${order.customerName}،`,
      body: `
        ${paragraph(`فيه تحديث على طلبك رقم <strong>#${orderNumber(order)}</strong>:`)}
        ${statusPill(`${escapeHtml(order.status)}${statusLabel ? ` <span dir="ltr" style="font-size:12px; color:${BRAND.muted}; font-weight:normal;">(${escapeHtml(statusLabel)})</span>` : ''}`)}
        ${STATUS_LINES[statusLabel] ? paragraph(STATUS_LINES[statusLabel]) : ''}
        ${itemsTable(order.items)}
        ${totalsTable(order)}
        ${orderAction(order)}`,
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

const emailJsReady = () => Object.values(config.emailJs).every(Boolean);

/**
 * EmailJS: the template in the EmailJS dashboard uses {{to_email}} as "To", {{subject}} as the subject,
 * {{from_name}} as the sender name and {{{html}}} (three braces: no escaping) as the whole body.
 */
async function sendWithEmailJs({ to, subject, html, text }) {
  const { serviceId, templateId, publicKey, privateKey } = config.emailJs;
  const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      accessToken: privateKey,
      template_params: { to_email: to, subject, html, text: text || '', from_name: parseSender(config.emailFrom).name },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const error = new Error(`EmailJS answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
    error.status = response.status;
    throw error;
  }
}

async function sendWithResend({ to, subject, html, text, headers }) {
  const { error } = await new Resend(config.resendApiKey).emails.send({ from: config.emailFrom, to, subject, html, text, headers });
  if (error) throw new Error(error.message);
}

export const emailConfigured = () => Boolean(emailJsReady() || config.brevoApiKey || config.resendApiKey);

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
    const provider = emailJsReady() ? 'EmailJS' : config.brevoApiKey ? 'Brevo' : 'Resend';
    if (provider === 'EmailJS') await sendWithEmailJs({ to, subject, html, text });
    else if (provider === 'Brevo') await sendWithBrevo({ to, subject, html, text, headers });
    else await sendWithResend({ to, subject, html, text, headers });
    // No address in the log: it only confirms that the provider accepted the email.
    console.info(`[email] Sent "${subject}" via ${provider}.`);
    return true;
  } catch (err) {
    console.error(`[email] Failed to send "${subject}":`, err.message);
    return false;
  }
}
