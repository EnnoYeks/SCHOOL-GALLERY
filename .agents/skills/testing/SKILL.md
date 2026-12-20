---
name: testing
description: >
  Prove a change with a test or a real run before calling it done. Use when
  adding logic, fixing a bug, or touching auth, payments, or saved data, and
  whenever the user says test, TDD, regression, or verify.
metadata:
  short-description: "Behavior tests and a real run before claiming done"
user-invocable: false
---

# Testing

A change is not done because it typechecks.

- Test behavior a user can see, not private function names or mock call counts.
- A bug fix gets a regression check that failed before the fix.
- Auth, money, and anything that deletes or overwrites data get a test. A label change does not.
- Run the project's existing test command. If there is none, exercise the path in the browser and say what you clicked.
- Do not claim a test passed unless you saw the pass.
- Keep tests small. One reason to fail. No sleeps that paper over a race.
- Do not snapshot an entire page unless the project already does that.

Red, then green, when the project already has a runner. Do not add a new test framework for a one-line fix.
