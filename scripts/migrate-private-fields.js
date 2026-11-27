#!/usr/bin/env node
/**
 * One-off migration: move admin_note and min_price off the public
 * products/$id node into product_private/$id.
 *
 * Background: products/ is world-readable (database.rules.json), so internal
 * notes and the seller's floor price stored there could be read by anyone.
 * The app now writes them to product_private/$id (owner + superAdmin only)
 * and removes the public copy whenever a product is saved. This script does
 * the same for every existing product in one pass.
 *
 * Safety:
 *   - Dry-run by default: prints what it would change, writes nothing.
 *   - Never overwrites a value already present in product_private/$id.
 *   - For each product, the private copy is written and read back before the
 *     public copy is removed. If that fails, the product is left untouched.
 *   - firebase-admin bypasses security rules, so this can run before or after
 *     the rules deploy. Deploy the new rules first anyway: until they are
 *     live, owners can't read the moved notes back in the app.
 *
 * Usage:
 *   node scripts/migrate-private-fields.js           # dry-run (default, safe)
 *   node scripts/migrate-private-fields.js --write   # perform the migration
 *
 * Auth: firebase-admin applicationDefault(), same as
 * scripts/backfill-products-by-owner.js.
 */

const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getDatabase } = require("firebase-admin/database");

const DATABASE_URL =
  "https://product-shelf-inventory-default-rtdb.europe-west1.firebasedatabase.app";

const WRITE_MODE = process.argv.includes("--write");
const PRIVATE_FIELDS = ["admin_note", "min_price"];

initializeApp({ credential: applicationDefault(), databaseURL: DATABASE_URL });
const db = getDatabase();

const hasValue = (v) => v !== undefined && v !== null && v !== "";

async function main() {
  console.log(
    `\nMoving ${PRIVATE_FIELDS.join(", ")} to product_private/ in ${WRITE_MODE ? "WRITE" : "DRY-RUN"} mode against:\n  ${DATABASE_URL}\n`
  );

  const products = (await db.ref("products").once("value")).val() || {};
  const existingPrivate = (await db.ref("product_private").once("value")).val() || {};

  let scanned = 0, toMove = 0, moved = 0, cleanedOnly = 0, failed = 0;

  for (const [id, product] of Object.entries(products)) {
    if (!product || typeof product !== "object") continue;
    scanned++;
    const publicKeys = PRIVATE_FIELDS.filter((k) => k in product);
    if (publicKeys.length === 0) continue;

    const current = existingPrivate[id] || {};
    // Only fill fields the private node doesn't already have, and only with
    // real values (empty "" notes are just removed from the public node).
    const additions = {};
    for (const k of publicKeys) {
      if (hasValue(product[k]) && !hasValue(current[k])) additions[k] = product[k];
    }

    toMove++;
    const summary = publicKeys.map((k) => `${k}=${JSON.stringify(product[k])}`).join(", ");
    console.log(`${WRITE_MODE ? "MOVE" : "WOULD MOVE"} ${id} (${product.title || "untitled"}): ${summary}`);
    if (!WRITE_MODE) continue;

    try {
      // Re-read just before writing: someone may have saved this product in
      // the app since the snapshot above, and their value must win.
      const fresh = (await db.ref(`product_private/${id}`).once("value")).val() || {};
      for (const k of Object.keys(additions)) {
        if (hasValue(fresh[k])) delete additions[k];
      }
      if (Object.keys(additions).length > 0) {
        await db.ref(`product_private/${id}`).update(additions);
        const check = (await db.ref(`product_private/${id}`).once("value")).val() || {};
        for (const [k, v] of Object.entries(additions)) {
          if (check[k] !== v) throw new Error(`read-back mismatch on ${k}`);
        }
      } else {
        cleanedOnly++;
      }
      const removals = Object.fromEntries(publicKeys.map((k) => [k, null]));
      await db.ref(`products/${id}`).update(removals);
      moved++;
    } catch (err) {
      failed++;
      console.error(`  FAILED ${id}: ${err.message} (public copy left in place)`);
    }
  }

  console.log(`\nScanned ${scanned} products; ${toMove} had public private-fields.`);
  if (WRITE_MODE) {
    console.log(`Moved: ${moved} (of which ${cleanedOnly} only needed the public copy removed). Failed: ${failed}.`);
  } else {
    console.log("Dry-run only. Re-run with --write to apply.");
  }
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
