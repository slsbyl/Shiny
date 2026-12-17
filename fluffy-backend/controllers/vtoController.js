import { Client } from '@gradio/client';
import { config } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

const TRY_ON_SPACE = 'fashn-ai/fashn-vton-1.5';

function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(',');
  const type = header.slice(5, header.indexOf(';'));
  return new Blob([Buffer.from(base64, 'base64')], { type });
}

function garmentCategory(category = '') {
  const value = category.toLowerCase();
  if (['bottom', 'pant', 'skirt', 'trouser'].some((word) => value.includes(word))) return 'bottoms';
  if (['dress', 'one-piece', 'abaya', 'jumpsuit'].some((word) => value.includes(word))) return 'one-pieces';
  return 'tops';
}

export const tryOn = asyncHandler(async (req, res) => {
  const { humanImage, productImage, category } = req.validated.body;

  // Local demo with VTO_STUB=on: answer with the person's own photo so UI and API tests are repeatable.
  if (config.vtoStub) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return res.json({ status: 'success', data: { resultImage: humanImage, stub: true } });
  }

  let result;
  try {
    // @gradio/client 2.x reads the key from `token` (1.x called it `hf_token`); without it every run counts as anonymous.
    const client = await Client.connect(TRY_ON_SPACE, config.huggingFaceApiKey ? { token: config.huggingFaceApiKey } : {});
    result = await client.predict('/try_on', {
      person_image: dataUrlToBlob(humanImage),
      garment_image: dataUrlToBlob(productImage),
      category: garmentCategory(category),
      garment_photo_type: 'model',
      num_timesteps: 30,
      guidance_scale: 1.5,
      seed: 42,
      segmentation_free: true,
    });
  } catch (err) {
    console.error('[vto] Try-on service failed:', err.message);
    // Hugging Face gives each account a daily amount of free GPU time; waiting a minute will not help then.
    if (/ZeroGPU|GPU quota|runs limit/i.test(err.message || '')) {
      throw new AppError(503, 'Virtual try-on has reached its limit for now. Please try again later today.', 'VTO_LIMIT');
    }
    throw new AppError(502, 'The try-on service is busy right now. Please try again in a minute.');
  }

  const resultImage = result?.data?.[0]?.url || result?.data?.[0];
  if (typeof resultImage !== 'string') throw new AppError(502, 'The try-on service returned no image.');
  res.json({ status: 'success', data: { resultImage } });
});
