import {
  parseStrictNumber,
  validateAmount,
  validateNumber,
} from '../src/utils/helpers/validationUtils';

describe('validation utilities', () => {
  it('rejects malformed numeric text that parseFloat would partially accept', () => {
    expect(parseStrictNumber('12abc')).toBeNull();
    expect(parseStrictNumber('1,200')).toBeNull();
    expect(validateNumber('12abc').isValid).toBe(false);
    expect(validateAmount('99.50BDT').isValid).toBe(false);
  });

  it('accepts finite decimal amount input', () => {
    expect(parseStrictNumber('99.50')).toBe(99.5);
    expect(parseStrictNumber('.75')).toBe(0.75);
    expect(validateAmount('0.01').isValid).toBe(true);
  });
});
