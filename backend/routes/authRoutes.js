const express = require('express');
const { register, login, getMe, logout, protectedRoute } = require('../controllers/authController');
const { validateRegister, validateLogin } = require('../middleware/validation');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// Fail fast if a handler name doesn't match the controller export
[
  ['register', register],
  ['login', login],
  ['protectedRoute', protectedRoute],
  ['getMe', getMe],
  ['logout', logout],
].forEach(([name, fn]) => {
  if (typeof fn !== 'function') {
    throw new Error(`authRoutes: handler "${name}" is not a function — check the controller export name`);
  }
});

// Public: you can't have a token before you've logged in
router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);

// Need a valid, unrevoked token
router.get('/me', authMiddleware, getMe);
router.post('/logout', authMiddleware, logout);
router.get('/protected', authMiddleware, protectedRoute);

module.exports = router;
