/**
 * Ambient declarations for the globals Mixxx injects into the QJSEngine
 * when it loads the mapping script (the same list eslint.config.js
 * declares for the *-scripts.js environment). Lets IDE static analysis
 * resolve them; never loaded by Mixxx itself.
 *
 * `components` is deliberately not declared: it resolves from the local
 *  midi-components-0-inout.js copy (declaring it would shadow the lib's
 *  real types with `any`).
 */
declare var engine: any;
declare var midi: any;
declare var script: any;
declare var print: any;
declare var console: any;
