import Product from '../models/productModel.js';
import { config } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { escapeHtml } from '../utils/html.js';

const productPage = (id) => `${config.frontendUrl}/product/${id}`;
const productImage = (id) => `${config.apiPublicUrl}/api/v1/products/${id}/image`;
const plain = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * A product link for posts, stories and chats: link-preview robots (Facebook, WhatsApp, Instagram, X)
 * read the photo, name and price from the tags below; people are sent straight on to the product page.
 * The website itself is a single-page app, so it cannot give robots per-product tags on its own.
 */
export const shareProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).select('name price compareAtPrice description').lean();
  if (!product) throw new AppError(404, 'This product is no longer available.');

  const url = `${config.apiPublicUrl}/share/product/${product._id}`;
  const target = productPage(product._id);
  const price = `${Number(product.price).toLocaleString('en-US')} EGP`;
  const onSale = Number(product.compareAtPrice) > Number(product.price);
  const description = `${price}${onSale ? ` (was ${Number(product.compareAtPrice).toLocaleString('en-US')} EGP)` : ''} · ${plain(product.description, 150) || 'Timeless, modest pieces for a brighter you.'}`;
  const meta = (property, content) => `<meta property="${property}" content="${escapeHtml(content)}">`;

  res.set({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=600',
    'Content-Security-Policy': "default-src 'none'; img-src https: http:; style-src 'unsafe-inline'; frame-ancestors 'none'",
  });
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(product.name)} – Shiny</title>
<meta name="description" content="${escapeHtml(description)}">
${meta('og:site_name', 'Shiny')}
${meta('og:type', 'product')}
${meta('og:title', `${product.name} – Shiny`)}
${meta('og:description', description)}
${meta('og:url', url)}
${meta('og:image', productImage(product._id))}
${meta('og:image:alt', product.name)}
${meta('product:price:amount', String(product.price))}
${meta('product:price:currency', 'EGP')}
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${escapeHtml(target)}">
<meta http-equiv="refresh" content="0; url=${escapeHtml(target)}">
</head>
<body style="font-family:sans-serif;text-align:center;padding:40px;">
<p><a href="${escapeHtml(target)}">${escapeHtml(product.name)} on Shiny</a></p>
</body>
</html>`);
});

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
const money = (value) => `${Number(value).toFixed(2)} EGP`;

/**
 * Product catalogue feed for Meta Commerce Manager (Facebook and Instagram catalogue, carousel and
 * collection ads, Instagram shopping tags). Also accepted by Google Merchant Center and TikTok catalogues.
 * Paste this URL as a "scheduled feed" so the catalogue updates itself.
 */
export const metaCatalogFeed = asyncHandler(async (req, res) => {
  const products = await Product.find().select('name price compareAtPrice description stock category image images').sort({ createdAt: -1 }).lean();
  const header = ['id', 'title', 'description', 'availability', 'condition', 'price', 'sale_price', 'link', 'image_link', 'brand', 'product_type'];
  const rows = products
    .filter((product) => product.image || product.images?.length)
    .map((product) => {
      const onSale = Number(product.compareAtPrice) > Number(product.price);
      return [
        String(product._id),
        plain(product.name, 150),
        plain(product.description, 5000) || plain(product.name, 150),
        product.stock > 0 ? 'in stock' : 'out of stock',
        'new',
        money(onSale ? product.compareAtPrice : product.price),
        onSale ? money(product.price) : '',
        productPage(product._id),
        productImage(product._id),
        'Shiny',
        product.category || '',
      ]
        .map(csvCell)
        .join(',');
    });

  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'public, max-age=900' });
  res.send([header.join(','), ...rows].join('\n'));
});
