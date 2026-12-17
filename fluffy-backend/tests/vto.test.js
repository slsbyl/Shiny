import { beforeEach, describe, expect, it, vi } from 'vitest';

// Set before the app (and its config) is imported; dotenv never overwrites a value that is already set.
const gradio = vi.hoisted(() => {
  process.env.HUGGINGFACE_API_KEY = 'hf_testkey';
  return { connect: vi.fn(), predict: vi.fn() };
});
vi.mock('@gradio/client', () => ({ Client: { connect: gradio.connect } }));

const { api } = await import('./helpers.js');

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const tryOn = () => api().post('/api/v1/vto').send({ humanImage: PIXEL, productImage: PIXEL, category: 'Skirt' });

describe('virtual try-on', () => {
  beforeEach(() => {
    gradio.connect.mockReset().mockResolvedValue({ predict: gradio.predict });
    gradio.predict.mockReset();
  });

  it('sends the Hugging Face key under the option name the client reads', async () => {
    gradio.predict.mockResolvedValue({ data: [{ url: 'https://space.hf.space/file=result.png' }] });
    const res = await tryOn();
    expect(res.status).toBe(200);
    expect(res.body.data.resultImage).toBe('https://space.hf.space/file=result.png');
    expect(gradio.connect).toHaveBeenCalledWith('fashn-ai/fashn-vton-1.5', { token: 'hf_testkey' });
    expect(gradio.predict.mock.calls[0][1].category).toBe('bottoms');
  });

  it('says the daily limit is reached instead of "try again in a minute" when the GPU quota runs out', async () => {
    gradio.predict.mockRejectedValue(new Error('You have exceeded your ZeroGPU runs limit. Authenticate with a Hugging Face token for more quota'));
    const res = await tryOn();
    expect(res.status).toBe(503);
    expect(res.body.message).toBe('Virtual try-on has reached its limit for now. Please try again later today.');
  });

  it('asks to try again shortly for any other failure', async () => {
    gradio.predict.mockRejectedValue(new Error('Queue is full'));
    const res = await tryOn();
    expect(res.status).toBe(502);
    expect(res.body.message).toContain('try again in a minute');
  });
});
