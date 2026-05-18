// =============================================================================
// FILE: src/routes/client.routes.js
// PURPOSE: Endpoints for client data.
//
// ROUTES:
//   GET /clients   → return all active clients (for dropdowns and lookups)
// =============================================================================

const express    = require('express');
const router     = express.Router();
const { Client } = require('../models');

// GET /api/clients
// Returns the list of active clients sorted by company name.
// Used by the "New Order" form to populate the client selector.
router.get('/', async (req, res, next) => {
  try {
    const clients = await Client.findAll({
      where:      { isActive: true },
      attributes: ['id', 'companyName', 'contactName', 'ruc'],
      order:      [['companyName', 'ASC']]
    });
    return res.status(200).json({ success: true, data: clients });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
