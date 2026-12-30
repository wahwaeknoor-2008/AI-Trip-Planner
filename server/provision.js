import { provision } from "./reservations.js";
const [role, handle] = process.argv.slice(2);
if (!process.env.WAYFAR_DB)
  throw Error("Set WAYFAR_DB to a private database file.");
await provision(
  process.env.WAYFAR_DB,
  handle,
  process.env.WAYFAR_NEW_PASSWORD,
  role,
);
console.log("Created", role, handle);
