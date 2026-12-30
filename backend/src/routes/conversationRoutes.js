import { Router } from 'express';
import multer from 'multer';
import {
  sendMessage,
  getConversation,
  summarizeConversation,
  transcribeCustomerAudio,
  speakAiText,
} from '../controllers/conversationController.js';
import {
  validateMessage,
  validateObjectIdParam,
} from '../middleware/validation.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

router.post('/message', validateMessage, sendMessage);
router.post('/transcribe', upload.single('audio'), transcribeCustomerAudio);
router.post('/speak', speakAiText);
router.get('/:callId', validateObjectIdParam('callId'), getConversation);
router.post('/:callId/summary', validateObjectIdParam('callId'), summarizeConversation);

export default router;
