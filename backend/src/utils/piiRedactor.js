const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const phonePattern = /(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b/g;
const cardPattern = /\b(?:\d[ -]*?){13,19}\b/g;

const looksLikeCard = (value) => {
  const digits = value.replace(/\D/g, '');
  let sum = 0;
  let doubleDigit = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }

  return digits.length >= 13 && digits.length <= 19 && sum % 10 === 0;
};

export const redactPii = (input) => {
  if (!input) return input;
  return String(input)
    .replace(emailPattern, '[REDACTED_EMAIL]')
    .replace(phonePattern, '[REDACTED_PHONE]')
    .replace(cardPattern, (match) => (looksLikeCard(match) ? '[REDACTED_CARD]' : match));
};
