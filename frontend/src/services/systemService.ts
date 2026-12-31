import { api } from './api';

export interface SystemHealth {
  success: boolean; status: string; database: string; aiService: string;
  aiModel: string | null; aiModelVersion: string | null;
  aiCapabilities: Record<string, string>; aiSafetyNotice: string;
}

export async function getSystemHealth(): Promise<SystemHealth> {
  const response = await api.get<SystemHealth>('/health');
  return response.data;
}
