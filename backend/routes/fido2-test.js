const express = require('express');

const router = express.Router();

router.get('/test', (req, res) => {
  res.json({ message: 'FIDO2 routes are working' });
});

module.exports = router;
