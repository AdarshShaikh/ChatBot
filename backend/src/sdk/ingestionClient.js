import axios from 'axios';
import { env } from '../config/env.js';

export const postInferenceLog = async (payload) => {
  const response = await axios.post(env.ingestionApiUrl, payload, {
    timeout: 3000,
    validateStatus: (status) => status >= 200 && status < 300
  });
  return response.data;
};
