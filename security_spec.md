# Security Specification: MkopaLite

## Data Invariants
- A transaction must belong to a user (`userId`).
- A user can only access their own transactions.
- Transactions must have a valid `amount` (number), `type` (income/expense), and `category`.
- `userId` is derived from the authenticated request (though in this prototype we use a hardcoded ID for simplicity, the rules would use `request.auth.uid`).

## The Dirty Dozen Payloads (Deny Cases)
1. **Identity Spoofing**: `CREATE /users/bob/transactions` as User `Alice`.
2. **Missing Fields**: `CREATE` transaction without `amount`.
3. **Invalid Types**: `amount` is a string `"1000"`.
4. **Invalid Enum**: `type` is `"transfer"`.
5. **ID Poisoning**: Document ID > 128 characters.
6. **Shadow Fields**: `CREATE` with `isVerified: true`.
7. **Negative Amount**: `amount` is `-5000`.
8. **Unauthorized List**: `LIST /users/bob/transactions` as User `Alice`.
9. **Mutation of Immutable**: `UPDATE` `userId` on existing transaction.
10. **Resource Exhaustion**: `category` string > 50 characters.
11. **Future Dating**: `date` is `2099-01-01`.
12. **Blanket Read**: `LIST /users` collection.

## Test Runner (Logic Check)
All above must return `PERMISSION_DENIED`.
Rules must use `isValidTransaction()` helper.
