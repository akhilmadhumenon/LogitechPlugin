# Demo sandbox

Open **this folder** as the Cursor window for the keypad demo. Keep the cockpit plugin repo closed so agents edit dummy files only.

```bash
cd demo-sandbox
./reset.sh
```

## Files

| File | Use |
|---|---|
| `cart.js` | Tests, Explain, Refactor, Review, Fix. `calc` adds price+qty instead of multiplying. |
| `inventory.js` | Second agent, so two slots light up. |
| `pricing.ts` | Types. Parameters have no annotations. |
| `scripts/slow-task.sh` | Shell gate + Kill. Agent asks to run it; you approve from the keypad, then Kill. |

## Keypad loop

1. Focus `cart.js`. Prompts page → **Tests** or **Review**. Approve the shell if it asks to run `npm test`.
2. Focus `inventory.js`. Fire **Explain** or **Refactor** for a second slot.
3. Focus `pricing.ts`. Fire **Types**.
4. Agent prompt: `Run npm run slow and wait for it to finish.` Approve from the keypad, then **Kill**.
5. `./reset.sh` before the next take.
