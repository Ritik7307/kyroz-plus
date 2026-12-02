import express from 'express';
import { getDishCosting, updateIngredientPrice, updateDishRecipe, updateBulkRecipes, deleteDishRecipe } from '../controllers/costing.controller';
import { authenticateToken, isAdmin } from '../middleware/auth.middleware';

const router = express.Router();

router.put('/recipe/bulk', authenticateToken, updateBulkRecipes);
router.put('/ingredient', authenticateToken, updateIngredientPrice);
router.get('/dish/:dishId', authenticateToken, getDishCosting);
router.put('/dish/:dishId/recipe', authenticateToken, updateDishRecipe);
router.delete('/recipe/:dishId', authenticateToken, deleteDishRecipe);

// Protect all diagnostic/injection utilities behind admin authentication
router.use(authenticateToken, isAdmin);
router.get('/fix-yields', async (req, res) => {
  try {
    const Recipe = require('../models/Recipe').default;
    const SemiFinishedGood = require('../models/SemiFinishedGood').default;
    const sfgRecipes = await Recipe.find({ targetModel: 'SemiFinishedGood' });
    let updatedCount = 0;
    
    for (const recipe of sfgRecipes) {
      if (recipe.operationalYield === 1 || recipe.targetYield === 1) {
        const sfg = await SemiFinishedGood.findById(recipe.targetId);
        if (sfg && sfg.batchYield && sfg.batchYield > 1) {
          recipe.operationalYield = sfg.batchYield;
          recipe.targetYield = sfg.batchYield;
          await recipe.save();
          updatedCount++;
        }
      }
    }
    res.json({ success: true, updatedCount });
  } catch(e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/inject-biryani-debug', async (req, res) => {
  try {
    const { injectBiryani } = require('../controllers/biryaniInject.controller');
    await injectBiryani(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/inject-fastfood-debug', async (req, res) => {
  try {
    const { injectFastFood } = require('../controllers/fastFoodInject.controller');
    await injectFastFood(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/inject-more-fastfood-debug', async (req, res) => {
  try {
    const { injectMoreFastFood } = require('../controllers/moreFastFoodInject.controller');
    await injectMoreFastFood(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/inject-chicken-debug', async (req, res) => {
  try {
    const { injectChicken } = require('../controllers/chickenInject.controller');
    await injectChicken(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/inject-more-chicken-debug', async (req, res) => {
  try {
    const { injectMoreChicken } = require('../controllers/moreChickenInject.controller');
    await injectMoreChicken(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/dump', async (req, res) => {
  try {
    const user = await require('../models/User').default.findOne({ email: 'vijayshankarprajapati29@gmail.com' });
    const PortionMaster = require('../models/PortionMaster').default;
    const pt = await PortionMaster.findOne({ name: 'Aloo Gobhi Matar Portion', userId: user._id });
    if (!pt) return res.json({ error: 'Portion not found' });
    
    res.json({ pt });
  } catch(e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/debug', async (req, res) => {
  try {
    const Dish = require('../models/Dish').default;
    const Recipe = require('../models/Recipe').default;
    const { getRecipeDetailsRecursive } = require('../controllers/costing.controller');
    const user = await require('../models/User').default.findOne({ email: 'vijayshankarprajapati29@gmail.com' });
    const dish = await Dish.findOne({ name: 'Aloo Gobhi Matar (Semi-Gravy)', userId: user._id });
    if (!dish) return res.json({ error: 'Dish not found' });
    const recipe = await Recipe.findOne({ targetModel: 'Dish', targetId: dish._id });
    if (!recipe) return res.json({ error: 'Recipe not found' });
    
    let details: any[] = [];
    for (const ing of recipe.ingredients) {
      const resolved = await getRecipeDetailsRecursive(ing.itemModel, ing.itemId, ing.quantity, user._id);
      details = details.concat(resolved);
    }
    res.json({ details });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/inject-mutton-debug', async (req, res) => {
  try {
    const { debugInjectMuttonDishes } = require('../controllers/muttonInject.controller');
    await debugInjectMuttonDishes(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/inject-chinese-debug', async (req, res) => {
  try {
    const { injectChinese } = require('../controllers/chineseInject.controller');
    await injectChinese(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/inject-more-chinese-debug', async (req, res) => {
  try {
    const { injectMoreChinese } = require('../controllers/moreChineseInject.controller');
    await injectMoreChinese(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/inject-mandi-debug', async (req, res) => {
  try {
    const { injectMandi } = require('../controllers/mandiInject.controller');
    await injectMandi(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/inject-south-indian-debug', async (req, res) => {
  try {
    const { injectSouthIndian } = require('../controllers/southIndianInject.controller');
    await injectSouthIndian(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

router.get('/inject-tandoor-debug', async (req, res) => {
  try {
    const { injectTandoor } = require('../controllers/tandoorInject.controller');
    await injectTandoor(req, res);
  } catch(e: any) {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

export default router;
