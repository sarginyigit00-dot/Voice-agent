/**
 * The one switch for the self-serve "SaaS" side of Randevox: sign-in link,
 * demo tour, second package, CRM, extra agents and the analytics cards.
 *
 * false = hidden, true = everything is back. Nothing is deleted either way:
 * the code, the prices in app.config.ts and the database rows all stay.
 *
 * Keep this file free of imports — next.config.ts reads it too.
 */
export const SHOW_SAAS_FEATURES: boolean = false;
