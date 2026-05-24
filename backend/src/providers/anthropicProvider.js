import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

export const anthropicProvider = {
  name: 'claude',
  model: 'claude-3-5-sonnet-latest',

  async complete() {
    if (!env.anthropicApiKey) {
      throw new HttpError(501, 'Claude provider is scaffolded; set ANTHROPIC_API_KEY and implement account-specific model policy before enabling');
    }
  },

  async stream() {
    if (!env.anthropicApiKey) {
      throw new HttpError(501, 'Claude streaming provider is scaffolded; set ANTHROPIC_API_KEY before enabling');
    }
  }
};
