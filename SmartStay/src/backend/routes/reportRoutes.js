const router = require('express').Router();
const { authenticateToken } = require('../middleware/authMiddleware');
const c = require('../controllers/adminController');
router.use(authenticateToken);
router.get('/mine', c.myReports);
router.post('/', c.createReport);
module.exports = router;
