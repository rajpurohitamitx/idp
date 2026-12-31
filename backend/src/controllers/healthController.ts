import { prisma } from '../config/db';
import { h, ok } from '../utils/http';
import { getAiServiceStatus } from '../services/ai/aiClient';

export const health = h(async (_req, res) => {
  let database = 'connected';
  try { await prisma.$queryRaw`SELECT 1`; } catch { database = 'disconnected'; }
  const ai = await getAiServiceStatus();
  const aiService = ai ? (ai.trainedModelLoaded ? 'model_loaded' : 'degraded') : 'disconnected';
  res.status(database === 'connected' ? 200 : 503).json({ success: database === 'connected', status: database === 'connected' && ai?.status === 'healthy' ? 'healthy' : 'degraded', database, aiService, aiModel: ai?.model ?? null, aiModelVersion: ai?.modelVersion ?? null, aiCapabilities: ai?.capabilities ?? {}, aiSafetyNotice: ai?.safetyNotice ?? 'AI service unavailable', timestamp: new Date().toISOString() });
});
