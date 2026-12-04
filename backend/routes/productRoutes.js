import express from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { requirePermission } from '../middleware/rbacMiddleware.js';
import {
  getProducts,
  getProductById,
  createProduct,
  compareProductsHandler,
  saveComparisonHandler,
  getComparisonsHandler,
} from '../controllers/productController.js';

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('products:read', 'searchProducts'), getProducts);
router.post('/', requirePermission('products:manage', 'createProduct'), createProduct);

// Specific sub-routes MUST precede /:id
router.get('/comparisons', requirePermission('products:read', 'listComparisons'), getComparisonsHandler);
router.post('/comparisons', requirePermission('comparisons:write', 'saveComparison'), saveComparisonHandler);
router.post('/compare', requirePermission('products:compare', 'compareProducts'), compareProductsHandler);

router.get('/:id', requirePermission('products:read', 'getProductDetails'), getProductById);

export default router;
