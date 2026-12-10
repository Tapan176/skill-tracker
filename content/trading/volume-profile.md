---
title: "Volume profile and market profile"
summary: "Volume at price instead of volume over time: Point of Control, the 70% value area, high and low volume nodes, session vs visible vs fixed range profiles, profile shapes, anchored VWAP and Market Profile (TPO) basics, with a pandas profile and value-area calculator."
parent: technical-analysis
order: 140
level: advanced
tags: [trading, technical-analysis, volume-profile, market-profile, vwap]
updated: 2026-12-09
sources:
  - https://www.tradingview.com/support/solutions/43000502040-volume-profile
  - https://in.tradingview.com/support/solutions/43000725590-time-price-opportunity-charts-explained
  - https://www.tradingview.com/support/solutions/43000713306-time-price-opportunity-tpo-indicator/
  - https://en.wikipedia.org/wiki/Market_profile
  - https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-overlays/volume-by-price
---

## TL;DR

A normal volume bar shows **how much traded in each time period**. A **volume profile** turns that sideways and shows **how much traded at each price**. The price with the most volume is the **Point of Control (POC)**; the band around it that holds about **70%** of the volume is the **value area**, bounded by the **value area high (VAH)** and **value area low (VAL)**. Peaks in the histogram are **high volume nodes (HVNs)**, where price tends to slow down; valleys are **low volume nodes (LVNs)**, where price tends to move quickly. **Anchored VWAP** adds the average price paid since a chosen event, and **Market Profile (TPO)** does a similar job using time instead of volume. These tools describe where the market has done business; they do not predict where it goes next.

## Explained simply

### The problem, before any jargon

An ordinary price chart tells you where price went. The volume bars underneath tell you how much was traded in each time slot: so many shares between 9:15 and 9:45, so many between 9:45 and 10:15. What they do not tell you is *at which prices* all that trading happened.

That matters, because a price where thousands of buyers and sellers happily did business is very different from a price the market rushed through in two minutes. The first is a price the market agreed was fair. The second is a price almost nobody wanted. If you are trying to decide where price might stall, or where it might move fast, you want to know which prices were busy and which were empty. A **volume profile** answers exactly that question: it shows volume by price instead of volume by time.

### The picture to keep in your head

Imagine a town's vegetable market over one day, and a clerk who writes down every sale of tomatoes by its price per kilo.

- At the end of the day the clerk draws one horizontal bar per price, as long as the kilos sold at that price. That sideways histogram is the **volume profile**. Each bar is a **row**, and the price width of a row (₹1, ₹2, 5 index points) is the **row size**.
- The longest bar is the price at which most tomatoes changed hands. That is the **Point of Control (POC)**: the price the town most agreed on today.
- The band of prices around the POC that holds about **70%** of the day's kilos is the **value area**. Its top edge is the **value area high (VAH)** and its bottom edge the **value area low (VAL)**. Think of it as "the normal price range for today".
- A bulge in the histogram, where lots of trading clustered, is a **high volume node (HVN)**. When price comes back there, it tends to slow down and wander, because plenty of people are willing to trade there.
- A thin spot, where hardly anything traded, is a **low volume node (LVN)**. Price passed through quickly, so when it returns, it often passes through quickly again, or bounces off the edge.

Where the market analogy breaks: tomato prices are set by stall owners, while in a financial market every price is the result of buyers and sellers meeting, and the busy prices shift from day to day. The profile describes what already happened; it does not predict what comes next.

### Step by step: a small profile by hand

Suppose the clerk's tally for one day, in kilos sold at each price, is:

| Price (₹/kg) | Kilos | Bar |
| --- | --- | --- |
| 48 | 85 | `########` |
| 46 | 15 | `#` |
| 44 | 60 | `######` |
| 42 | 160 | `################` |
| 40 | 300 | `##############################` |
| 38 | 150 | `###############` |
| 36 | 110 | `###########` |
| 34 | 20 | `##` |

Now find the POC and value area the way most charting platforms do.

1. **Total volume**: 85 + 15 + 60 + 160 + 300 + 150 + 110 + 20 = **900 kg**.
2. **Target for the value area**: 70% of 900 = **630 kg**.
3. **POC**: the biggest row is ₹40 with 300 kg. Start the value area there. Running total: **300**.
4. Look at the next row above (₹42, 160) and the next row below (₹38, 150). Add the bigger one, ₹42. Running total: 300 + 160 = **460**.
5. Next candidates: above is ₹44 (60), below is ₹38 (150). Add ₹38. Running total: **610**. Still short of 630.
6. Next candidates: above ₹44 (60), below ₹36 (110). Add ₹36. Running total: **720**, which passes 630. Stop.
7. Result: **POC ₹40, VAL ₹36, VAH ₹42**. The value area actually holds 720 / 900 = **80%**, not exactly 70%, because whole rows are added one at a time.

Two more things stand out. The thin row at ₹46 (15 kg) sits between the main bulge and a smaller bulge at ₹48: that is an **LVN**, a price the market skipped through. And with coarse rows, the value area edges jump in steps, so treat VAH and VAL as zones, not exact prices.

### How traders read it the next day

The thinking behind volume profile comes from **auction market theory**: the market keeps searching for prices where both sides will trade (value), then tests whether a new price is accepted.

- If tomorrow opens **inside** yesterday's value area (₹36 to ₹42 here), the market is in **balance**: price often rotates between VAL, POC and VAH.
- If it opens **above VAH** and buyers keep trading there for hours, the new price is **accepted** and value is moving up.
- If it pokes above VAH and quickly falls back inside, the higher price was **rejected**. Price may then travel through thin areas toward the POC.

Profiles also come in different shapes. A **D shape** (fat middle) is a balanced day. A **P shape** (bulge at the top) is a rally that settled higher; a **b shape** (bulge at the bottom) is selling that settled lower. A long thin profile is a trend day, and two bulges with a gap between them (a **double distribution**) mean value moved during the session.

### Two cousins: anchored VWAP and Market Profile

**VWAP** (volume-weighted average price) is the average price paid, weighted by how much traded at each price. An **anchored VWAP** starts counting from a bar you choose, such as an earnings gap. Example from three days after a gap: (62.00 × 8M + 63.50 × 4M + 61.00 × 3M) / 15M = **$62.20**. That is the average cost of everyone who bought since the news. If price is below it, that group is losing on average.

**Market Profile** (also called a **TPO** chart, for "time price opportunity") builds the same kind of sideways histogram but counts *time* instead of volume: each 30-minute period gets a letter, and every price touched in that period gets the letter. It is useful where real volume is not available, such as spot forex.

### How to spot it

- You see horizontal bars along the right or left side of a chart: that is a volume profile, usually with the POC highlighted.
- Someone says "yesterday's POC", "back inside value" or "acceptance above VAH": they are reading a session profile.
- Price stalls and chops at one level for hours: that level is probably building an HVN.
- Price jumps several rows in minutes on a breakout: it is crossing an LVN.
- Your platform's value area does not hold exactly 70%: it adds whole rows, and platforms differ in when they stop.
- A profile built from 30-minute bars instead of tick data is an approximation, because the volume inside each bar has to be spread across its range by guesswork.

## Core idea

[[volume-analysis]] introduced POC and value area in one paragraph. This page goes further: how profiles are built, which kind to use, how traders read them, and where they mislead.

### Volume at price

Take every trade in a period, group them by price, and add up the volume at each price row. Plot the totals as horizontal bars on the price axis. That is the profile.

- **Row size** (bin, tick size): the price width of each row, e.g. ₹1, 5 Nifty points, $0.10. Too fine and the profile is noisy; too coarse and detail disappears.
- **Point of Control (POC)**: the row with the highest volume. The price the market "agreed" on most.
- **Value area (VA)**: the smallest band of rows around the POC holding a set share of total volume, by convention **70%** (the default on TradingView, and the classic Market Profile figure, roughly one standard deviation of a normal distribution, about 68%).
- **VAH / VAL**: the top and bottom of the value area.
- **High volume node (HVN)**: a local peak in the profile. Lots of two-way trade happened there, so it acts like a magnet or a congestion zone where price tends to slow and rotate.
- **Low volume node (LVN)**: a local valley. Price passed through quickly (often during a breakout), so there was little interest. When price returns, it often moves through quickly again or is rejected at its edge.
- **Naked (virgin) POC**: the POC of an earlier session that price has not traded back to since. Some traders watch these as targets. It is a convention with little formal testing.

```chart
title: Volume profile with POC and value area
caption: Horizontal bars show volume traded at each price. POC (orange) is the busiest price; the blue bars are the value area holding about 70% of the volume, between VAL and VAH.
path: [[0,95],[8,102],[16,98],[24,103],[32,99.5],[40,101.5],[48,99],[56,101],[64,97],[72,104],[79,100.5]]
bars: 80
noise: 0.06
profile: { bins: 26 }
```


### How the value area is computed

The standard approach (TradingView documents essentially this):

1. Compute total volume and the target = 70% × total.
2. Start at the POC row.
3. Look at the next row above and the next row below; add whichever has more volume (ties go to the row above in TradingView's version).
4. Repeat until the included volume reaches the target. The top included row is VAH, the bottom is VAL.

The classic CBOT Market Profile method compared **two rows at a time** on each side. Platforms also differ on whether they stop just before or just after crossing 70%. With coarse rows these small choices move VAH/VAL by a row or two, so do not treat them as precise prices.

### Kinds of profile

| Profile | Range it covers | Typical use |
| --- | --- | --- |
| **Session** (daily) profile | One trading session each, drawn side by side | Day trading; yesterday's POC, VAH and VAL as today's reference levels |
| **Visible range** profile | Whatever bars are on screen | Quick overview; changes when you scroll or zoom |
| **Fixed range** profile | A range you choose, e.g. a whole base or a rally | Studying one structure, e.g. where volume built during a consolidation |
| **Periodic** profile | Each week or month | Swing trading levels |
| **Composite** profile | Many sessions merged | Longer-term value and major HVN/LVN levels |
| **Anchored** profile | From a chosen bar (an event) to now | Volume since an earnings gap or a major low |

TradingView offers session, session HD, visible range, fixed range, periodic and auto-anchored versions.

### Common profile shapes

| Shape | Look | Typical story |
| --- | --- | --- |
| **D** (normal / balanced) | Fat in the middle, thin at both ends | Two-sided, range-bound session; value is accepted |
| **P** | Bulge near the top, thin tail below | Rally then acceptance higher; often short covering or buying after an early drop |
| **b** | Bulge near the bottom, thin tail above | Selling then acceptance lower; often long liquidation |
| **Thin / elongated** | Long, narrow, no clear bulge | Trend day: price kept moving, little agreement anywhere |
| **Double distribution** | Two bulges separated by an LVN | Price moved from one value area to another during the session |

### Reading a profile: auction logic

Volume profile is rooted in **auction market theory**: markets move to find prices where both sides will trade (value), then move away to test whether a new price is accepted.

```mermaid
flowchart TD
    A["Price opens"] --> B{"Inside yesterday's value area?"}
    B -- "Yes" --> C["Balance likely: expect rotation between VAL, POC and VAH"]
    B -- "No: above VAH or below VAL" --> D{"Does price build volume and hold outside?"}
    D -- "Yes: acceptance" --> E["Value is migrating: trend or new range"]
    D -- "No: rejected back inside" --> F["Failed auction: price may rotate toward POC or the far side"]
```

Popular rules of thumb (for example that price re-entering the value area tends to travel to the other side) are trading folklore; test them before relying on them.

### Anchored VWAP

The session **VWAP** (volume-weighted average price) restarts every day. An **anchored VWAP (AVWAP)** starts from a bar you choose and runs until now:

```text
AVWAP_t = sum(typical price_i × volume_i) / sum(volume_i), summed from the anchor bar to bar t
typical price = (high + low + close) / 3
```

Common anchors: an earnings gap, a major swing high or low, an IPO day, a breakout bar, the start of the year. Interpretation: AVWAP is the average cost of everyone who traded since that event. Price above it means that group is, on average, in profit; below means in loss. Traders watch it as dynamic support or resistance. Brian Shannon popularised AVWAP among retail traders.

### Market Profile and TPO basics

**Market Profile** was developed by J. Peter Steidlmayer, a trader at the Chicago Board of Trade (CBOT), and popularised through the CBOT in the 1980s. Instead of volume, it counts **time**:

- The session is split into periods, classically **30 minutes**, each with a letter (A, B, C, …).
- Each price touched during a period gets that period's letter: a **TPO** (time price opportunity).
- Stacking the letters sideways produces a profile; the price with the most TPOs is the TPO POC, and the 70% band is the TPO value area.
- **Initial balance (IB)**: the range of the first hour (the first two 30-minute periods classically). A narrow IB often precedes range extension; a wide one, a quieter day (folklore, not law).
- **Single prints**: rows touched in only one period, a sign of fast movement, like LVNs.
- **Poor high / poor low**: a session extreme with several TPOs and no tail, suggesting an incomplete auction that may be revisited.

TPO profiles work even where true volume is unreliable (for example spot forex). Volume profiles and TPO profiles usually look similar but can differ when a lot of volume trades in a short time.

### Data caveats

- **Bar data is an approximation.** Proper profiles use tick or trade data. Building a profile from 30-minute OHLC bars means guessing how volume was spread inside each bar (usually evenly from low to high). The example below does exactly that. Use finer bars (1-minute) or tick data when it matters.
- **Fragmented volume.** Indian stocks trade on both NSE and BSE; US stocks on many venues. A single-exchange profile misses part of the volume.
- **Forex and CFDs** show tick volume, not traded units ([[volume-analysis]]). Futures volume (e.g. Nifty or ES futures) is often preferred for index profiles.
- **Evidence.** There is little rigorous public research showing volume-profile levels predict returns after costs. They are useful for organising levels and understanding where trade happened.

## Example

All prices are hypothetical.

### 1. Read a session profile by hand (INR)

An NSE stock's session (13 half-hour bars, 755,000 shares in total) produces the profile shown in the code output below. Key numbers:

- **POC ₹1,005** (96,100 shares at that row)
- **Value area ₹1,003 to ₹1,011**, holding about 588,600 of 755,000 shares ≈ **78%**
- An **LVN at ₹1,009** (40,300 shares) between a morning HVN around ₹1,004 to ₹1,007 and an afternoon HVN around ₹1,010 to ₹1,012: a **double distribution**. The stock spent the morning balancing near ₹1,005, then moved up and built a second area of value.

Why 78% and not 70%? Target = 0.70 × 755,000 = 528,500. Expanding from the POC, the value area reached ₹1,003 to ₹1,010 with about 525,100 shares (69.5%, just short), and adding the next row (₹1,011, about 63,500 shares) pushed it to about 588,600 (78.0%). Coarse ₹1 rows make the boundary jumpy; a platform that stops *before* crossing 70% would report ₹1,003 to ₹1,010 instead.

**How a trader might use it tomorrow (scenarios, not predictions):**

| Tomorrow's open | Reading | Possible plan |
| --- | --- | --- |
| Inside ₹1,003 to ₹1,011 | Balance | Expect rotation; fade moves toward VAH/VAL only with confirmation |
| Above ₹1,011 and holding for the first hour | Acceptance higher | Look for longs on pullbacks to ₹1,011 to ₹1,012 (old VAH, now support) |
| Above ₹1,011 then falls back inside | Rejection | Watch the LVN at ₹1,009: price may move through it quickly toward the POC at ₹1,005 |

### 2. Anchored VWAP after an earnings gap (USD)

A US stock gaps up on results and trades three days:

| Day | Typical price | Volume |
| --- | --- | --- |
| 1 (anchor) | $62.00 | 8,000,000 |
| 2 | $63.50 | 4,000,000 |
| 3 | $61.00 | 3,000,000 |

AVWAP after day 3 = (62.00 × 8M + 63.50 × 4M + 61.00 × 3M) / (8M + 4M + 3M) = (496M + 254M + 183M) / 15M = 933M / 15M = **$62.20**.

Day 3's typical price ($61.00) is below the AVWAP: on average, everyone who bought since the earnings gap is now slightly underwater. Traders who use AVWAP would watch whether price reclaims $62.20 (gap buyers back in profit) or stays below it (pressure from those buyers selling at breakeven).

### 3. pandas: build a profile, value area and anchored VWAP

```python
import numpy as np
import pandas as pd

# Hypothetical 30-minute bars for an NSE stock (INR), one session
bars = pd.DataFrame({
    "high":   [1012, 1010, 1008, 1007, 1005, 1007, 1008, 1006, 1011, 1015, 1016, 1014, 1013],
    "low":    [1002, 1004, 1003, 1003, 1003, 1004, 1005, 1003, 1005, 1009, 1011, 1010, 1010],
    "close":  [1009, 1005, 1004, 1006, 1004, 1006, 1005, 1005, 1010, 1014, 1012, 1011, 1012],
    "volume": [ 90,   60,   55,   50,   45,   40,   45,   50,   80,   85,   60,   40,   55],  # thousand shares
})

def volume_profile(bars, tick=1):
    """Spread each bar's volume evenly over the price rows it covered."""
    rows = {}
    for _, b in bars.iterrows():
        levels = np.arange(b["low"], b["high"] + tick, tick)
        for p in levels:
            rows[p] = rows.get(p, 0) + b["volume"] / len(levels)
    return pd.Series(rows).sort_index()

def value_area(profile, pct=0.70):
    """Grow out from the POC, adding the bigger neighbouring row each step."""
    poc = profile.idxmax()
    target = pct * profile.sum()
    prices = list(profile.index)
    lo = hi = prices.index(poc)
    total = profile.iloc[lo]
    while total < target:
        up = profile.iloc[hi + 1] if hi + 1 < len(prices) else -1
        down = profile.iloc[lo - 1] if lo > 0 else -1
        if up >= down:                       # ties go to the row above
            hi += 1; total += up
        else:
            lo -= 1; total += down
    return poc, prices[lo], prices[hi], total / profile.sum()

prof = volume_profile(bars)
poc, val, vah, share = value_area(prof)
for price, vol in prof[::-1].items():           # print top price first
    tag = " <- POC" if price == poc else (" <- VAH" if price == vah else (" <- VAL" if price == val else ""))
    print(f"{price:>5} {vol:6.1f} {'#' * int(vol // 2)}{tag}")
print(f"POC {poc}, value area {val}-{vah} holds {share:.1%} of volume")

# Anchored VWAP from bar 8 (say, the 13:15 bar where news broke)
anchor = 8
tp = (bars["high"] + bars["low"] + bars["close"]) / 3
seg = slice(anchor, None)
avwap = (tp[seg] * bars["volume"][seg]).cumsum() / bars["volume"][seg].cumsum()
print("Anchored VWAP:", avwap.round(2).tolist())
```

Expected output (pandas 2.x/3.x, NumPy 2.x):

```text
 1016   10.0 #####
 1015   22.1 ###########
 1014   30.1 ###############
 1013   43.9 #####################
 1012   52.1 ##########################
 1011   63.5 ############################### <- VAH
 1010   62.1 ###############################
 1009   40.3 ####################
 1008   48.6 ########################
 1007   68.6 ##################################
 1006   81.1 ########################################
 1005   96.1 ################################################ <- POC
 1004   73.4 ####################################
 1003   54.8 ########################### <- VAL
 1002    8.2 ####
POC 1005, value area 1003-1011 holds 78.0% of volume
Anchored VWAP: [1008.67, 1010.73, 1011.33, 1011.38, 1011.43]
```

Checks:

- First bar spreads 90,000 shares over 11 rows (₹1,002 to ₹1,012): 90 / 11 = 8.18 thousand per row. Only that bar reached ₹1,002, so that row shows 8.2.
- The anchored VWAP's first value is the anchor bar's typical price: (1,011 + 1,005 + 1,010) / 3 = 3,026 / 3 = ₹1,008.67.
- The afternoon AVWAP (about ₹1,011.4) sits right at the VAH: two independent tools pointing at the same zone, which is the kind of confluence traders look for.

With real data, replace the even-spread assumption with 1-minute bars or tick data ([[market-data-with-python]]), and use the same `value_area` function.

## Pitfalls

- **Treating POC and VAH/VAL as exact prices.** They depend on row size, the date range, the data source and the value-area algorithm. Treat them as zones.
- **Visible-range profiles that change as you scroll.** If you zoom out, the POC moves. Use session, fixed-range or anchored profiles for levels you plan to trade.
- **Profiles from coarse bars.** Spreading a 30-minute bar's volume evenly is a guess. Profiles from daily bars are rough approximations of where volume actually traded.
- **Ignoring where volume is missing.** Single-exchange data, tick volume in forex and wash-traded crypto volume can all produce misleading profiles.
- **Anchoring AVWAP everywhere.** With enough anchors, price is always near one of them. Anchor only at events that changed the story (results, a major high or low).
- **Believing the rules of thumb.** Value-area "rules" and naked-POC magnets are popular but lightly tested. Log them in your [[trading-journal]] and test them ([[backtesting]]) before trusting them.
- **Forgetting the bigger picture.** A beautiful intraday profile does not override the daily trend or a results announcement tomorrow ([[chart-reading-workflow]]).

## Revision questions

<details>
<summary>What is the difference between a normal volume histogram and a volume profile?</summary>

A normal volume histogram shows volume per time period along the time axis. A volume profile shows total volume traded at each price level along the price axis, so it reveals where (at what prices) the market did the most business rather than when.

</details>

<details>
<summary>Explain how the 70% value area is calculated.</summary>

Compute 70% of total volume. Start at the POC row, then repeatedly compare the next row above and below and add the one with more volume, until the included volume reaches the target. The top included row is VAH and the bottom is VAL. Platforms differ slightly (single vs paired rows, stopping before or after 70%).

</details>

<details>
<summary>What are HVNs and LVNs, and how does price tend to behave at each?</summary>

High volume nodes are peaks in the profile where much two-way trade occurred; price tends to slow, rotate and congest there. Low volume nodes are valleys where little traded because price moved quickly; when price returns it often moves through them quickly or is rejected at their edge.

</details>

<details>
<summary>Compute the anchored VWAP from three days: typical prices $62.00, $63.50, $61.00 with volumes 8M, 4M, 3M.</summary>

(62.00 × 8M + 63.50 × 4M + 61.00 × 3M) / 15M = (496M + 254M + 183M) / 15M = 933M / 15M = $62.20.

</details>

<details>
<summary>What is a TPO, and what is the initial balance in Market Profile?</summary>

A TPO (time price opportunity) is a letter placed at each price touched during a time period, classically 30 minutes, so the profile counts time spent at each price instead of volume. The initial balance is the price range of the first hour of the session.

</details>

<details>
<summary>Why might two traders see different POCs for the same stock and day?</summary>

Their profiles may use different row sizes, different data (tick data vs bars, one exchange vs consolidated volume), different ranges (session vs visible range vs fixed range) or different value-area algorithms. The POC is an estimate that depends on these settings.

</details>

## Related

- [[volume-analysis]]
- [[support-and-resistance]]
- [[day-trading]]
- [[market-microstructure]]
- [[wyckoff-method]]
- [[market-data-with-python]]
