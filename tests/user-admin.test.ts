import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword, verifyPassword } from '../src/lib/auth';
import {
  normalizeRoleInput,
  normalizeUsername,
  validateUserCredentialsInput,
} from '../src/lib/users/user-admin';

test('User Admin 1: username and role normalization + validation reject bad inputs', () => {
  assert.equal(normalizeUsername('  Riya.Mehta  '), 'riya.mehta');
  assert.equal(normalizeRoleInput('lead_analyst'), 'LEAD_ANALYST');
  assert.equal(normalizeRoleInput('unknown_role'), 'SALES');

  assert.match(
    validateUserCredentialsInput({ username: 'ab', password: 'Password1', requirePassword: true }) || '',
    /at least 3 characters/i
  );
  assert.match(
    validateUserCredentialsInput({ username: 'bad user!', password: 'Password1', requirePassword: true }) || '',
    /only contain/i
  );
  assert.match(
    validateUserCredentialsInput({ username: 'riya.mehta', password: '123', requirePassword: true }) || '',
    /at least 6 characters/i
  );
  assert.equal(
    validateUserCredentialsInput({ username: 'riya.mehta', password: '', requirePassword: false }),
    null
  );
  assert.equal(
    validateUserCredentialsInput({ username: 'riya.mehta', password: 'Dfurn@2026', requirePassword: true }),
    null
  );
});

test('User Admin 2: PBKDF2 password hashing verifies issued credentials and /users UI has zero em dashes', () => {
  const hash = hashPassword('Dfurn@2026');
  assert.ok(hash.startsWith('pbkdf2:'));
  assert.equal(verifyPassword('Dfurn@2026', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);

  const uiCode = fs.readFileSync(
    path.join(process.cwd(), 'src/app/(dashboard)/users/page.tsx'),
    'utf8'
  );
  assert.equal(uiCode.includes('\u2014'), false, '/users UI must contain zero em dashes');
});
