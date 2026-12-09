export const PHONE_REGEX = /^[6-9]\d{9}$/;

/**
 * Strips non-digit characters and caps at 10 digits for Indian mobile input fields.
 */
export const sanitizePhoneInput = (value) =>
  String(value || '')
    .replace(/\D/g, '')
    .slice(0, 10);

/**
 * Returns an error string if the phone number is non-empty and invalid, or '' if valid/empty.
 */
export const getPhoneError = (value) => {
  const cleaned = String(value || '').trim();
  if (!cleaned) return '';
  if (!/^\d+$/.test(cleaned)) {
    return 'Phone number must contain digits only.';
  }
  if (cleaned.length !== 10) {
    return 'Phone number must be exactly 10 digits.';
  }
  if (!PHONE_REGEX.test(cleaned)) {
    return 'Enter a valid 10-digit mobile number starting with 6–9.';
  }
  return '';
};

export const isValidPhone = (value) => PHONE_REGEX.test(String(value || '').trim());

/**
 * Validates person/vendor name: at least 2 characters and must contain letters.
 */
export const getNameError = (value, label = 'Name') => {
  const cleaned = String(value || '').trim();
  if (!cleaned) return '';
  if (cleaned.length < 2) {
    return `${label} must be at least 2 characters.`;
  }
  if (cleaned.length > 150) {
    return `${label} cannot exceed 150 characters.`;
  }
  if (!/[A-Za-z]/.test(cleaned)) {
    return `${label} must include letters.`;
  }
  return '';
};

export const isValidName = (value) => {
  const cleaned = String(value || '').trim();
  return cleaned.length >= 2 && cleaned.length <= 150 && /[A-Za-z]/.test(cleaned);
};

/**
 * Validates general text fields like Description / Purchased From (min 2 chars).
 */
export const getMinTextError = (value, minLen = 2, label = 'Field') => {
  const cleaned = String(value || '').trim();
  if (!cleaned) return '';
  if (cleaned.length < minLen) {
    return `${label} must be at least ${minLen} characters.`;
  }
  return '';
};

export const isValidMinText = (value, minLen = 2) =>
  String(value || '').trim().length >= minLen;

/**
 * Validates optional text fields (if typed, must meet minLen).
 */
export const getOptionalMinTextError = (value, minLen = 2, label = 'Field') => {
  const cleaned = String(value || '').trim();
  if (!cleaned) return '';
  if (cleaned.length < minLen) {
    return `${label} must be at least ${minLen} characters.`;
  }
  return '';
};

export const isValidOptionalMinText = (value, minLen = 2) => {
  const cleaned = String(value || '').trim();
  return !cleaned || cleaned.length >= minLen;
};

/**
 * Validates a positive numeric amount with optional upper bound.
 */
export const getAmountError = (value, { max, maxMessage, label = 'Amount' } = {}) => {
  if (String(value ?? '').trim() === '') return '';
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return `${label} must be greater than 0.`;
  }
  if (max !== undefined && num > max) {
    return maxMessage || `${label} cannot exceed ₹${Number(max).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`;
  }
  return '';
};
