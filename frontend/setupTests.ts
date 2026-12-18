import "@testing-library/jest-dom";
import { TextEncoder, TextDecoder } from "util";

// jsdom does not expose TextEncoder/TextDecoder; @stellar/stellar-sdk needs them at import time.
Object.assign(globalThis, { TextEncoder, TextDecoder });

// Guarded so suites using `@jest-environment node` (API route tests) can load this file.
if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = jest.fn();
}

if (typeof window !== "undefined" && !window.scrollTo) {
  window.scrollTo = jest.fn();
}

