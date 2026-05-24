import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { getConversation, listConversations } from '../services/conversationService.js';
import { cancelConversation } from '../services/chatService.js';
import { prisma } from '../config/prisma.js';
import { isDatabaseUnavailable, localStore } from '../services/localStore.js';

const router = Router();

router.get('/', asyncHandler(async (req, res) => {
  const conversations = await listConversations();
  res.json({ conversations });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const conversation = await getConversation(req.params.id);
  if (!conversation) throw new HttpError(404, 'Conversation not found');
  res.json({ conversation });
}));

router.post('/:id/cancel', asyncHandler(async (req, res) => {
  const cancelledActiveRun = await cancelConversation(req.params.id);
  try {
    await prisma.conversation.update({
      where: { id: req.params.id },
      data: { cancelled: true }
    });
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    await localStore.updateConversation(req.params.id, { cancelled: true });
  }
  res.json({ status: 'cancelled', cancelledActiveRun });
}));

export default router;
