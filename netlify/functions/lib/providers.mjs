// Add a new processor (e.g. stripe.mjs) here and the rest of the app does not change.
import * as square from "./square.mjs";
export const PROVIDERS = { square };
export const DEFAULT_PROVIDER = "square";
