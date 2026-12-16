/**
 * Moves product photos that are still stored inside the database (data URLs) to Cloudinary and
 * keeps only their URLs. Nothing is deleted: each photo is uploaded first, then its product points
 * at the uploaded copy. Safe to run again (already-moved photos are skipped; identical photos are
 * stored once).
 *
 *   npm run move-images            # dry run: only reports what would move
 *   npm run move-images -- --apply # does it (needs DATABASE_URL and CLOUDINARY_URL)
 */
import { config } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import Product from '../models/productModel.js';
import { imagesOnCloudinary, storeImages } from '../services/imageService.js';

const apply = process.argv.includes('--apply');
const isData = (value) => typeof value === 'string' && value.startsWith('data:');

async function main() {
  if (apply && !imagesOnCloudinary()) throw new Error('Set CLOUDINARY_URL first.');
  await connectDatabase(config.databaseUrl);

  const products = await Product.find().select('name image images').lean();
  let photos = 0;
  let bytes = 0;
  for (const product of products) {
    const inside = [product.image, ...(product.images ?? [])].filter(isData);
    if (!inside.length) continue;
    photos += inside.length;
    bytes += inside.reduce((sum, value) => sum + value.length, 0);
    if (!apply) {
      console.log(`would move ${inside.length} photo(s) of "${product.name}"`);
      continue;
    }
    const moved = await storeImages({ image: product.image, images: product.images ?? [] });
    await Product.updateOne({ _id: product._id }, { image: moved.image, images: moved.images });
    console.log(`moved ${inside.length} photo(s) of "${product.name}"`);
  }
  const size = `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  console.log(apply ? `Done: ${photos} photo(s), ${size} taken out of the database.` : `${photos} photo(s), ${size} would leave the database. Run with --apply to move them.`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
