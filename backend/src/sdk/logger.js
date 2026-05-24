export const preview = (value, maxLength = 600) => {
  if (!value) return '';
  const normalized = Array.isArray(value)
    ? value.map((item) => `${item.role}: ${item.content}`).join('\n')
    : String(value);
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}...` : normalized;
};

export const structuredLog = (payload) => {
  console.log(JSON.stringify({ type: 'llm_inference', ...payload }));
};
