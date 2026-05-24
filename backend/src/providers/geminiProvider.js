import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

export const geminiProvider = {
  name: 'gemini',
  model: 'gemini-1.5-pro',

  async complete() {
    if (!env.geminiApiKey) {
      throw new HttpError(501, 'Gemini provider is scaffolded; set GEMINI_API_KEY and implement account-specific model policy before enabling');
    }
  },

  async stream() {
    if (!env.geminiApiKey) {
      throw new HttpError(501, 'Gemini streaming provider is scaffolded; set GEMINI_API_KEY before enabling');
    }
  }
};
