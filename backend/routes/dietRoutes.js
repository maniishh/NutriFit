const express = require('express');
const rateLimit = require('express-rate-limit');
const { auth } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const {
  generateDietPlan,
  getDietPlans,
  getDietPlan,
  updateDietPlan,
  deleteDietPlan,
  addFeedback
} = require('../controllers/dietController');

const router = express.Router();

// Validation middleware
const validateDietPlanRequest = (req, res, next) => {
  const { preferences, duration } = req.body;
  
  if (duration && (isNaN(duration) || duration < 1 || duration > 30)) {
    return res.status(400).json({
      success: false,
      message: 'Duration must be between 1 and 30 days'
    });
  }

  next();
};

// All routes require authentication
router.use(auth);

const demoAiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skip: (req) => !req.user?.isDemo,
  keyGenerator: (req) => req.user?.id?.toString(),
  message: { message: 'Demo AI limit reached (10 requests per 15 min). Create a free account for unlimited access!' }
});

router.post('/generate', demoAiLimiter, asyncHandler(generateDietPlan));
router.get('/', asyncHandler(getDietPlans));
router.get('/:id', asyncHandler(getDietPlan));
router.put('/:id', asyncHandler(updateDietPlan));
router.delete('/:id', asyncHandler(deleteDietPlan));
router.post('/:id/feedback', asyncHandler(addFeedback));

module.exports = router;