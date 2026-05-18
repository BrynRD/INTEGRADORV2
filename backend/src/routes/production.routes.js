const express = require('express');
const router = express.Router();

const {
  getStages,
  getCurrentProduction
} = require('../controllers/production.controller');

// ====================== ROUTES ======================

router.get('/stages', getStages);
router.get('/current', getCurrentProduction);

module.exports = router;