const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
    startInterview,
    endInterview,
    getInterviews,
    getInterview,
} = require('../controllers/interviewController');

router.use(protect);
router.post('/start', startInterview);
router.post('/:id/end', endInterview);
router.get('/', getInterviews);
router.get('/:id', getInterview);

module.exports = router;
