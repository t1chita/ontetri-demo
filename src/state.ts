import { Store } from "./domain/store.js";

/** Single shared store for the demo process. */
export const store = Store.open();
