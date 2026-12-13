import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertFromBase,
  convertValues,
  detectSourceBase,
  isValidBaseInput,
  sanitizePinDigit,
  verifyPin,
} from './base-converter';

test('converts decimal 255 to binary, octal, and hexadecimal', () => {
  const result = convertFromBase('decimal', '255');
  assert.equal(result.ok, true);
  assert.deepEqual(result.values, {
    binary: '11111111',
    decimal: '255',
    octal: '377',
    hexadecimal: 'FF',
  });
});

test('converts binary 101010 to decimal, octal, and hexadecimal', () => {
  const result = convertFromBase('binary', '101010');
  assert.equal(result.ok, true);
  assert.deepEqual(result.values, {
    binary: '101010',
    decimal: '42',
    octal: '52',
    hexadecimal: '2A',
  });
});

test('converts octal 755 to all bases', () => {
  const result = convertFromBase('octal', '755');
  assert.equal(result.ok, true);
  assert.deepEqual(result.values, {
    binary: '111101101',
    decimal: '493',
    octal: '755',
    hexadecimal: '1ED',
  });
});

test('converts lowercase hexadecimal deadbeef and trims whitespace', () => {
  const result = convertFromBase('hexadecimal', '  dead beef ');
  assert.equal(result.ok, true);
  assert.deepEqual(result.values, {
    binary: '11011110101011011011111011101111',
    decimal: '3735928559',
    octal: '33653337357',
    hexadecimal: 'DEADBEEF',
  });
});

test('handles zero and negative numbers accurately', () => {
  const zero = convertFromBase('decimal', '0');
  assert.equal(zero.ok, true);
  assert.deepEqual(zero.values, {
    binary: '0',
    decimal: '0',
    octal: '0',
    hexadecimal: '0',
  });

  const negative = convertFromBase('decimal', '-42');
  assert.equal(negative.ok, true);
  assert.deepEqual(negative.values, {
    binary: '-101010',
    decimal: '-42',
    octal: '-52',
    hexadecimal: '-2A',
  });
});

test('supports arbitrary-precision 64-bit+ BigInt conversions without loss', () => {
  const result = convertFromBase('hexadecimal', 'FFFFFFFFFFFFFFFF');
  assert.equal(result.ok, true);
  assert.equal(result.values?.decimal, '18446744073709551615');
  assert.equal(result.values?.binary, '1'.repeat(64));
  assert.equal(result.values?.octal, '1777777777777777777777');
});

test('rejects invalid characters per base', () => {
  assert.equal(isValidBaseInput('binary', '102'), false);
  assert.equal(isValidBaseInput('octal', '78'), false);
  assert.equal(isValidBaseInput('decimal', '12A'), false);
  assert.equal(isValidBaseInput('hexadecimal', '1G'), false);

  const err = convertFromBase('binary', '1020');
  assert.equal(err.ok, false);
  assert.equal(err.errorCode, 'INVALID_FORMAT');
  assert.equal(err.errorBase, 'binary');
});

test('detects source base respecting last edited field', () => {
  const values = {
    binary: '1111',
    decimal: '32',
    octal: '17',
    hexadecimal: 'F',
  };
  assert.equal(detectSourceBase(values, 'decimal'), 'decimal');

  const res = convertValues(values, 'decimal');
  assert.equal(res.ok, true);
  assert.equal(res.values?.binary, '100000');
  assert.equal(res.values?.hexadecimal, '20');
});

test('returns EMPTY_INPUT when all fields are blank', () => {
  const res = convertValues(
    { binary: '', decimal: '', octal: '', hexadecimal: '' },
    null,
  );
  assert.equal(res.ok, false);
  assert.equal(res.errorCode, 'EMPTY_INPUT');
});

test('verifies exact 4-digit PIN 1759', () => {
  assert.equal(verifyPin(['1', '7', '5', '9']), true);
  assert.equal(verifyPin(['1', '7', '5', '8']), false);
  assert.equal(verifyPin(['1', '7', '5']), false);
  assert.equal(sanitizePinDigit('a7b'), '7');
  assert.equal(sanitizePinDigit('x'), '');
});
