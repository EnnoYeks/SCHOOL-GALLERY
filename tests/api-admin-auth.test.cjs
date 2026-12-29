const assert = require("node:assert/strict");
const Module = require("node:module");
const test = require("node:test");

const originalLoad = Module._load;
let decodedToken;
let revokedCheck;
Module._load = function (request, parent, isMain) {
  if (request === "firebase-admin/app") {
    return { cert: () => ({}), getApps: () => [{}], initializeApp: () => ({}) };
  }
  if (request === "firebase-admin/auth") {
    return {
      getAuth: () => ({
        verifyIdToken: async (_token, checkRevoked) => {
          revokedCheck = checkRevoked;
          return decodedToken;
        }
      })
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

process.env.FIREBASE_SERVICE_ACCOUNT = "{}";
process.env.ADMIN_EMAILS = " Admin@School.edu,other@school.edu ";
const { requireAdmin } = require("../api/_auth");
Module._load = originalLoad;

function response() {
  return {
    code: null,
    body: null,
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test("server admin authorization uses the verified email allowlist", async () => {
  decodedToken = { uid: "user-1", email: "admin@school.edu", email_verified: true };
  const res = response();

  const admin = await requireAdmin({ headers: { authorization: "Bearer valid-token" } }, res);

  assert.equal(admin.uid, "user-1");
  assert.equal(revokedCheck, true);
  assert.equal(res.code, null);
});

test("custom claims do not bypass the verified email allowlist", async () => {
  decodedToken = { uid: "user-2", email: "not-listed@school.edu", email_verified: true, admin: true };
  const res = response();

  const admin = await requireAdmin({ headers: { authorization: "Bearer valid-token" } }, res);

  assert.equal(admin, null);
  assert.equal(res.code, 403);
});

test("an allowlisted email must still be verified", async () => {
  decodedToken = { uid: "user-3", email: "admin@school.edu", email_verified: false };
  const res = response();

  const admin = await requireAdmin({ headers: { authorization: "Bearer valid-token" } }, res);

  assert.equal(admin, null);
  assert.equal(res.code, 403);
});

test("missing admin allowlist fails as a server configuration error", async () => {
  const configured = process.env.ADMIN_EMAILS;
  delete process.env.ADMIN_EMAILS;
  const res = response();
  let admin;
  try {
    admin = await requireAdmin({ headers: { authorization: "Bearer valid-token" } }, res);
  } finally {
    process.env.ADMIN_EMAILS = configured;
  }
  assert.equal(admin, null);
  assert.equal(res.code, 503);
});

test("missing Firebase service credentials fail as a server configuration error", async () => {
  const configured = process.env.FIREBASE_SERVICE_ACCOUNT;
  delete process.env.FIREBASE_SERVICE_ACCOUNT;
  const res = response();
  let admin;
  try {
    admin = await requireAdmin({ headers: { authorization: "Bearer valid-token" } }, res);
  } finally {
    process.env.FIREBASE_SERVICE_ACCOUNT = configured;
  }
  assert.equal(admin, null);
  assert.equal(res.code, 503);
});
