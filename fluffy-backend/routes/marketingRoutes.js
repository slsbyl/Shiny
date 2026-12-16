import express from 'express';
import { metaCatalogFeed, shareProduct } from '../controllers/marketingController.js';
import { validateObjectId } from '../middleware/validate.js';

/** Public links used by social media: product share pages and the ads catalogue feed. */
const router = express.Router();

router.get('/share/product/:id', validateObjectId, shareProduct);
router.get('/api/v1/feeds/meta.csv', metaCatalogFeed);

export default router;
