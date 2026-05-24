import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';
import { openaiProvider } from './openaiProvider.js';
import { anthropicProvider } from './anthropicProvider.js';
import { geminiProvider } from './geminiProvider.js';
import { ollamaProvider } from './ollamaProvider.js';

const providers = {
  openai: openaiProvider,
  ollama: ollamaProvider,
  claude: anthropicProvider,
  gemini: geminiProvider
};

export const getProvider = (name = env.defaultProvider) => {
  const provider = providers[name];
  if (!provider) throw new HttpError(400, `Unsupported provider: ${name}`);
  return provider;
};

export const listProviders = () => Object.values(providers).map(({ name, model }) => ({ name, model }));
