import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { setAuthToken, setUnauthorizedHandler } from '../api/client.js';

// Reset everything after each test so one test can never affect the next one.
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  setAuthToken(null);
  setUnauthorizedHandler(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
