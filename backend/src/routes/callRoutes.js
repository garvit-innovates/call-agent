import { Router } from 'express';
import {
  startCall,
  endCall,
  clearAllActiveCalls,
  listCalls,
  getCallDetails,
} from '../controllers/callController.js';
import {
  validateStartCall,
  validateEndCall,
  validateObjectIdParam,
} from '../middleware/validation.js';

const router = Router();

router.post('/start', validateStartCall, startCall);
router.post('/end', validateEndCall, endCall);
router.post('/clear-active', clearAllActiveCalls);
router.get('/', listCalls);
router.get('/:id', validateObjectIdParam('id'), getCallDetails);

export default router;
