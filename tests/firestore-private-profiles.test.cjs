const assert = require("node:assert/strict");
const fs = require("node:fs");

const rules = fs.readFileSync("firestore.rules", "utf8");
const auth = fs.readFileSync("js/hshs-auth-api.js", "utf8");
const db = fs.readFileSync("js/db.js", "utf8");

const usersStart = rules.indexOf("match /users/{uid}");
const publicStart = rules.indexOf("match /publicProfiles/{uid}");
const indexStart = rules.indexOf("match /userIndex/{id}");
assert.ok(usersStart >= 0 && publicStart > usersStart && indexStart > publicStart);

const privateUserRules = rules.slice(usersStart, publicStart);
assert.match(privateUserRules, /allow read: if isSelf\(uid\);/);
assert.doesNotMatch(privateUserRules, /allow read: if signedIn\(\)\s*\|\|\s*isSelf\(uid\)/);

const publicRules = rules.slice(publicStart, indexStart);
assert.match(publicRules, /allow read: if signedIn\(\);/);
assert.match(publicRules, /keys\(\)\.hasOnly/);
const indexRules = rules.slice(indexStart, rules.indexOf("match /posts/{id}"));
assert.match(indexRules, /resource\.data\.field == 'username' \|\| resource\.data\.uid == request\.auth\.uid/);
assert.match(indexRules, /id == 'username_' \+ request\.resource\.data\.value/);
for (const privateField of ["email", "phone", "whatsapp", "studentId", "location"]) {
  assert.ok(!publicRules.includes("'" + privateField + "'"), "public profile rules must exclude " + privateField);
}

assert.match(auth, /doc\(db\(\), "publicProfiles", uid\)/);
assert.match(auth, /syncPublicProfile\(user\.uid, data\)/);
const directory = db.slice(db.indexOf("async listUsers"), db.indexOf("async startDirectChat"));
assert.match(directory, /collection\(firestore, "publicProfiles"\)/);
assert.doesNotMatch(directory, /collection\(firestore, "users"\)/);
assert.match(directory, /doc\(firestore, "publicProfiles", id\)/);

console.log("Private account and public directory boundaries passed.");
