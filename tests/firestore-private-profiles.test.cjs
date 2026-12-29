const assert = require("node:assert/strict");
const fs = require("node:fs");

const rules = fs.readFileSync("firestore.rules", "utf8");
const userBlock = rules.slice(
  rules.indexOf("match /users/{uid}"),
  rules.indexOf("match /userIndex/{id}")
);

assert.match(userBlock, /allow read: if isSelf\(uid\);/);
assert.doesNotMatch(userBlock, /allow read: if signedIn\(\)\s*\|\|\s*isSelf\(uid\)/);
for (const field of ["email", "phone", "whatsapp", "studentId", "location"]) {
  assert.ok(userBlock.includes("!(" + "'" + field + "'" + " in request.resource.data)"),
    "public user document writes must exclude " + field);
}
assert.match(userBlock, /match \/private\/\{docId\}/);
assert.match(userBlock, /allow read, create, update: if isSelf\(uid\) && docId == 'contact';/);

console.log("Private Firestore profile access checks passed.");
