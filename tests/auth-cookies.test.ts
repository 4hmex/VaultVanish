import assert from "node:assert/strict";
import test from "node:test";
import { normalizeAuthCookieOptions, PERSISTENT_MAX_AGE } from "@/lib/supabase/cookies";

test("remembered login sets persistent maxAge while preserving delete semantics", () => {
  const persistent = normalizeAuthCookieOptions({ path: "/", httpOnly: true }, true);
  assert.equal(persistent.maxAge, PERSISTENT_MAX_AGE);
  assert.equal(persistent.sameSite, "lax");

  const deleted = normalizeAuthCookieOptions({ path: "/", maxAge: 0 }, true);
  assert.equal(deleted.maxAge, 0);
});

test("non-remembered login strips maxAge and expires for session cookies", () => {
  const session = normalizeAuthCookieOptions(
    { path: "/", maxAge: 3600, expires: new Date("2027-01-01T00:00:00Z") },
    false,
  );
  assert.equal("maxAge" in session, false);
  assert.equal("expires" in session, false);
  assert.equal(session.sameSite, "lax");
});
