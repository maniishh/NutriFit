const express = require('express');
const rateLimit = require('express-rate-limit');
const { auth } = require('../middleware/auth');
const {
  chatWithAI,
  getQuickSuggestions,
  getChatHistory
} = require('../controllers/chatController');

const router = express.Router();

// Debug middleware
router.use((req, res, next) => {
  console.log('Chat Route Request:', {
    method: req.method,
    path: req.path,
    headers: {
      authorization: req.headers.authorization ? 'Present' : 'Missing'
    }
  });
  next();
});

// All routes require authentication
router.use(auth);

// Debug middleware after auth
router.use((req, res, next) => {
  console.log('Authenticated User:', {
    userId: req.user.id,
    path: req.path
  });
  next();
});

const demoAiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skip: (req) => !req.user?.isDemo,
  keyGenerator: (req) => req.user?.id?.toString(),
  message: { message: 'Demo AI limit reached (10 requests per 15 min). Create a free account for unlimited access!' }
});

router.post('/message', demoAiLimiter, chatWithAI);
router.get('/suggestions', getQuickSuggestions);
router.get('/history', getChatHistory);

module.exports = router;