import type { BlackoutApi } from "../../preload/index";

declare global {
  interface Window {
    blackout: BlackoutApi;
  }
}

export {};
