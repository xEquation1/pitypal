# PityPal

A dependency-free event-wish calculator and finite-horizon pull planner for Genshin Impact. An original landscape and custom icons accompany the charts. No login, account link, official game art, telemetry or remote game API. The sample wallet and priorities are illustrative. Start with your own numbers.

## Run

Use Node.js 20 or newer. No installation step is needed.

```sh
npm test
npm start
```

Open http://127.0.0.1:4173 in a modern browser. Set PORT if busy. Serve the dist directory over HTTP(S) for static hosting. Opening the HTML directly from disk can block modules and workers.

- Run `node scripts/verify.js` for reproducible Monte Carlo comparisons.
- Run `node scripts/history.js dist/example.csv` for an example of offline analysis.
- The source archive includes the eight development commits. Run `git log --oneline` inside the extracted project. If your extractor omits hidden directories the files still run.
- [Rules and source notes](RULES.md) document the 7.3 review. [Rate config](dist/rules.js) separates HoYoverse disclosures, estimated hazards and their references. The in-game Details for your banner take precedence.

## Using the app

**Calculator** estimates the chance of acquiring additional copies on one active banner. One copy of an unowned character means C0, seven means C6. A weapon always assumes you charted it before wishing. Set pity to the number of pulls since a five-star in that pool. If your last five-star was off banner, turn on the promotional guarantee. Record the number of consecutive non-guaranteed character losses including the pending guarantee. A guaranteed win leaves that count unchanged. The chart marker starts at the smaller of budget and cap. Drag, tap or use the keyboard to inspect. Per wish is the probability of finishing exactly there. Percentages near certainty are rounded conservatively.

**Planner** uses the same wallet and starting counters. The calculator uses all funds. The planner excludes the reserve. The example targets Anastasya and Danica in sequence within the same window. Add to planner replaces the example with one target. Every row values one additional copy even if a previous target was missed. Enter up to six ordered opportunities. Set days to zero for the same deadline, otherwise enter days since the previous deadline, starting from today. Enter only incremental income. Priorities 1–10 are points earned for success. Optimisation runs in a worker and can take several seconds for alternating banners. Use the miss selector to see the contingent stopping rule. After a result, update the remaining rows, days, pity, guarantee and balance. A stopped row cannot be revisited. Simultaneous banners use your order. Each weapon row is a fresh course, except a carried point can be used if the first row is that very course. Neither collateral hits on the other weapon nor future shop refunds are counted.

**Share plan** copies a versioned URL fragment or saves a portable JSON plan. Open a file from the same dialog. A private deployment requires access. Anyone with the file or fragment can read all plan inputs, including any manually applied pity. Use non-identifying labels. Files and links contain no imported records. The app keeps edits in memory. Save a plan before refreshing.

## From pity to a distribution

Let p be previous misses since any five-star, j=p+1, and H the published cap. Let (a,h) be an estimated ramp start and its probability increment per wish. For j below H the conditional hazard is

    q(j) = base + sum over ramp segments [a,b] of h max(0, min(j,b) − a + 1)
    q(H) = 1.

Character parameters are base .006, H=90 and (74, .06). Weapons use .007, H=80, (63, .07) through 73 and (74, .035) thereafter. These fits need not reproduce the rounded consolidated rate. For a fresh pool the next-five-star wait T has survival

    P(T > n) = product from j=1 to n of (1 − q(j)).
    E[T] = sum from n=0 to H−1 of P(T > n).

A character state is (p, promotional guarantee, loss streak). A weapon state is (p, promotional guarantee, Fate Point). With probability 1−q increment p. Otherwise reset p to zero and branch as follows.

- Character guarantee gives the target and keeps the streak. At streak three without a pending guarantee the target is forced and the streak clears. Otherwise a direct win clears the streak, and a loss increments it and sets the guarantee. The baseline uses the published pre-Radiance 50/50. Early Radiance rescue odds by history are unresolved. The 55% consolidated figure cannot specify this transition table.
- With a point the weapon target is certain. Otherwise the promotional probability u is .75 or 1 under guarantee. Target and other promotional each receive u/2. Off banner receives 1−u. Both misses create a point. Only off banner creates a promotional guarantee. A new course removes the point.

These states contain the past information used by this model, making the chain Markov. Let x(n,s,k) be unfinished probability mass with k copies after n pulls. Start with unit mass at the chosen state with zero copies. For each edge of probability w, successor t and target indicator z, add

    x(n+1,t,k+z) += w x(n,s,k).

When k+z reaches the goal, route the mass to f(n+1) instead. The completion CDF F(n) is the sum of f through n. The median is the first n with F(n) at least .5. The mean is the sum of n f(n). The hard budget recursively adds H−p and the longest legal continuation after a five-star, independent of the estimated ramp. Computation is exact for the specified model up to floating-point error. It does not identify hidden game probabilities.

### Worked example

Start at character pity 89, with no guarantee or prior losses, aiming for one featured character. The next pull is necessarily a five-star. Under the baseline, half the mass finishes on pull one. The other half goes to zero pity with a promotional guarantee. On pull two the conditional five-star chance there is .006.

    f(1) = .5
    f(2) = .5 × .006 = .003
    F(2) = .503 = 50.3%

One pull gives the median. A worst-case budget is 1+90=91. This is covered by the distribution tests. For a weapon at 79 pity with no guarantee or point, the corresponding two-pull probability is .375 + .625 × .007 = .379375.

### Independent sampling

The sampler uses its own outcome logic and seeded Mulberry32 draws, sharing the config. It compares the entire empirical CDF to F. For N independent simulations the two-sided Dvoretzky–Kiefer–Wolfowitz bound gives a simultaneous 95% tolerance sqrt(log(40)/(2N)). With 100,000 runs and seed 7301 from fresh pools, maximum deviations were 0.391 and 0.187 percentage points for character and weapon respectively, versus 0.429 points allowed. This tests implementation consistency. The model assumptions remain uncertain.

## Optimal stopping

Let A(i) be spendable pulls accumulated through deadline i. Add fates and floor cumulative gems divided by 160, retaining the remainder, then subtract the initial reserve. Input income is deterministic. Let V(i,n,c,w) be maximum expected remaining priority score at row i after spending n pulls with character and weapon states c,w. For the terminal row V=0. Let next advance a row and expire the completed weapon course. A stop passes the current state to next at unchanged n. For a pull with transitions e, write s_e for the updated pair and z_e for its success indicator.

    S = V(next(i,c,w), n)
    P = sum_e p_e [z_e priority(i) + V(after(i,s_e,z_e), n+1)]
    V = S when n >= A(i), otherwise max(S,P).

Here after advances on success and stays on the same row on a miss. Saving wins numerical ties within 1e-12. The objective is expected weighted successes. Maximising the chance of every target or choosing banner order are different problems. For example with 100 wishes, fresh character pity and two character targets weighted 3 then 6, the policy tries at most 20 wishes on the first, stopping on success. After a miss on wish one it allows 19 more. Expected points are about 3.837 versus 2.422 for always pulling to success or exhaustion.

The solver propagates reachable spent ranges in topological order. Misses increase pity or guarantee group. Success advances the row. Backward induction reads only two adjacent spend layers and saves one bit per state and spend. For M reachable row/state combinations and B maximum spend the value pass takes O(MB) time and O(M) floating values plus policy bits and a dense state index. Forward replay merges equal states and tracks a separate mass for paths where all previous goals succeeded. This gives correlated joint odds and verifies the Bellman value. Small tests independently exhaust all actions.

## History and uncertainty

Use a single-account [UIGF v3](https://uigf.org/en/standards/uigf-legacy-v3.0.html) list or [v4](https://uigf.org/en/standards/UIGF.html) hk4e list with rank_type populated. Arrays and UTF-8 CSV work too. See [example](dist/example.csv). Use numeric IDs increasing in time, represented as strings for long JSON IDs. Accepted banner codes include 301 and 400 combined, and 302 separately. Each row represents one pull with rank 3, 4 or 5. The reader rejects incomplete rarity data, conflicting IDs, multiple accounts and impossible gaps. It removes exact duplicate wishes. It cannot detect every missing record. Only use contiguous exports. Without an observed reset, pity is a lower bound.

After the first observed five-star, compare the observed count K in the remaining L pulls with 12,000 model histories of exactly L pulls. Draw successive waits by inverting the survival distribution. Count only completions by L. The unfinished last interval contributes exposure. Display the 2.5th and 97.5th count quantiles, fraction strictly below K and fraction tied. This is a simulated reference interval under the assumed model. Selection, missing rows, stopping at wins and small samples can mislead. Mean complete waits are descriptive only. No featured wins, future luck or guarantee state are inferred from names.

DM Sans ships with its [SIL Open Font License](dist/OFL.txt). The project uses no official game artwork.
