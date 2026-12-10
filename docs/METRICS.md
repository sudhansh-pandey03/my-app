# Usage metrics (Suddh0)

Resume ke liye real numbers: kitne users, kitni generations, kitna time lagta hai, kitni successful hoti hain.

## Kaise kaam karta hai (simple flow)

1. User prompt bhejta hai → server action (`createProject` / `createMessage`) `Generation` table mein ek row banata hai: `status = RUNNING`, `startedAt = abhi`.
2. Us row ki `generationId` Inngest event (`code-agent/run`) ke saath jaati hai.
3. Inngest job khatam hone par `record-generation-metrics` step row update karta hai: `completedAt`, `durationMs`, aur `SUCCESS` ya `FAILED`.
4. Agar job crash ho jaaye aur saare retries fail ho jaayein, to `onFailure` handler row ko `FAILED` mark karta hai.
5. `/admin/stats` page in rows ko count/average karke dikhata hai.

`durationMs` = user ne prompt bheja tab se result save hone tak ka time (queue + agent + sandbox). Yahi user ko feel hota hai, isliye yahi "latency" hai.

## Setup (ek baar)

1. Migration ab Vercel production build khud chalata hai (`scripts/migrate-on-vercel.mjs`). Vercel env mein `DIRECT_URL` daalo: Neon ka direct connection string (host mein `-pooler` nahi hota).
2. Vercel → Project → Settings → Environment Variables mein add karo:
   `ADMIN_EMAILS=tumhara-email@gmail.com` (wahi email jisse Clerk mein login karte ho; multiple ho to comma se alag)
3. Redeploy karo.

## Numbers kaise dekhein

- **Page:** `https://<your-app>.vercel.app/admin/stats` (sirf ADMIN_EMAILS wale dekh sakte hain, baaki ko 404)
- **SQL (Neon SQL editor ya psql):**

```sql
-- Users
SELECT COUNT(*) FROM users;

-- Generations + success rate
SELECT status, COUNT(*) FROM "Generation" GROUP BY status;

-- Avg / median / p95 time (seconds), sirf successful runs
SELECT
  ROUND(AVG("durationMs") / 1000.0, 1) AS avg_s,
  ROUND((percentile_cont(0.5)  WITHIN GROUP (ORDER BY "durationMs") / 1000.0)::numeric, 1) AS p50_s,
  ROUND((percentile_cont(0.95) WITHIN GROUP (ORDER BY "durationMs") / 1000.0)::numeric, 1) AS p95_s
FROM "Generation" WHERE status = 'SUCCESS';
```

Note: tracking sirf is change ke deploy hone ke baad ki generations ka hai. Purani generations count nahi hongi.

## Interview mein kaise bolein

"Maine har AI generation ke liye ek `Generation` table banaya jisme start/end time aur status save hota hai. Start server action mein record hota hai, end Inngest step mein, aur crash hone par Inngest ka `onFailure` handler use FAILED mark karta hai. End timestamp ek `step.run` ke andar hai taaki retry par dobara na likha jaaye. Stats ke liye Postgres ka `percentile_cont` use kiya median aur p95 latency ke liye, kyunki sirf average outliers se bigad jaata hai."
