import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom doesn't implement these browser APIs
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};
window.confirm = () => true;

afterEach(() => {
  cleanup();
  try { localStorage.clear(); } catch { /* ignore */ }
});
