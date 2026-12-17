import { afterEach, describe, expect, it, vi } from 'vitest';
import { config } from '../config/env.js';
import { sendEmail } from '../services/emailService.js';

const saved = { ...config.emailJs };
afterEach(() => {
  Object.assign(config.emailJs, saved);
  vi.unstubAllGlobals();
});

describe('sending through EmailJS', () => {
  it('posts the message to EmailJS with the recipient, subject and HTML body', async () => {
    Object.assign(config.emailJs, { serviceId: 'service_x', templateId: 'template_y', publicKey: 'pub', privateKey: 'priv' });
    const fetchMock = vi.fn().mockResolvedValue(new Response('OK', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const ok = await sendEmail({ to: 'sara@test.local', subject: 'كود تأكيد طلبك من Shiny', html: '<p>123456</p>', text: '123456' });

    expect(ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.emailjs.com/api/v1.0/email/send');
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ service_id: 'service_x', template_id: 'template_y', user_id: 'pub', accessToken: 'priv' });
    expect(body.template_params).toMatchObject({ to_email: 'sara@test.local', subject: 'كود تأكيد طلبك من Shiny', html: '<p>123456</p>' });
  });

  it('reports a refused email as not sent instead of failing the request', async () => {
    Object.assign(config.emailJs, { serviceId: 's', templateId: 't', publicKey: 'p', privateKey: 'k' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('The Public Key is invalid', { status: 400 })));
    expect(await sendEmail({ to: 'sara@test.local', subject: 'x', html: '<p>x</p>' })).toBe(false);
  });

  it('is not used until all four EmailJS settings are filled in', async () => {
    Object.assign(config.emailJs, { serviceId: 's', templateId: 't', publicKey: 'p', privateKey: '' });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await sendEmail({ to: 'sara@test.local', subject: 'x', html: '<p>x</p>' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
