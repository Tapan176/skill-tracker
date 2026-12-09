---
title: "Data analysis and SQL with AI"
summary: "Using AI for spreadsheets, CSVs, SQL and charts without being fooled: every analysis mode (chat upload, code execution, spreadsheet add-ins, text-to-SQL, notebooks), verification habits and statistical sanity checks."
parent: null
order: 80
level: intermediate
tags: [data-analysis, sql, ai-tools, productivity]
updated: 2026-12-09
sources:
  - https://academy.claude.com/use-cases/verify-statistics-from-raw-data
  - https://academy.claude.com/tutorials/create-and-edit-files-with-claude-to-eliminate-hours-of-busy-work
  - https://academy.claude.com/courses/claude-101/other-ways-to-work-with-claude
  - https://www.postgresql.org/docs/current/sql-explain.html
  - https://pandas.pydata.org/docs/
---

## TL;DR

AI makes the mechanical parts of analysis (cleaning, joins, formulas, first-draft charts, SQL) fast, but it can produce confident, wrong numbers. The reliable pattern is: let the AI write and run code on your real data, make it show the code and intermediate counts, and check results against something you can verify independently (row counts, totals, a hand-computed sample). Use AI for speed, not for judgment about what the numbers mean.

## Explained simply

### The problem, before any jargon

A language model writes text that sounds right. Paste 5,000 rows of sales into a chat and ask for the average, and it may not calculate anything. It may produce a number that looks plausible. You cannot tell the difference from the outside. Everything else in this topic follows from that one fact: AI makes the mechanical parts of analysis fast (cleaning, joins, formulas, first-draft charts, SQL), and it can also hand you a confident, wrong number.

The fix is not to avoid AI. It is to make the AI do the work in a way you can inspect, and then to check the result against something you can verify independently.

### The picture to keep in your head

Think of the AI as a very fast junior analyst who never gets tired and sometimes invents numbers. You would not forward their spreadsheet to the CEO without checking. So you do three things:

- You make them **show their working**. In practice that means **code execution**: the model writes a short program (Python, SQL or a spreadsheet formula), a tool actually runs it on your real file, and the real result comes back. The code can be read, so a number from a tool is only as wrong as the code. A **code execution tool** is the sandbox that runs the program, often called an "analysis" or "code interpreter" feature.
- You give them **the map of the data**. For SQL that is the **schema**: table names, column names, types and how tables relate. **Text-to-SQL** means turning a plain-language question into a query, and it works far better when the schema is supplied.
- You **spot-check** two or three numbers yourself. A **sanity check** is a quick test that a result is plausible, such as "the regional totals add up to the grand total".

Rule one: never accept a number that was not computed by a tool you can inspect.

### Step by step: how a join quietly inflates revenue

This is the most common AI-generated mistake, and you can reproduce it on paper. Two tables:

- `orders`: one row per order, with a total. Here that is a **grain** of "one order". (**Grain** means what one row represents: one order, one order line, one user per day.)
- `order_items`: one row per item in an order, so many rows per order.

| order | order total | items in the order |
| --- | --- | --- |
| A | 100 | 2 |
| B | 200 | 1 |
| C | 50 | 3 |

1. Correct revenue is the sum of `orders` alone: 100 + 200 + 50 = **350**. There are 3 rows.
2. Now join orders to items so that each item row carries its order's total. A **fan-out** is a join that multiplies rows, because one order matches many items. Order A appears twice, B once, C three times: 6 rows.
3. Sum the order total column on the joined table: 100 x 2 + 200 x 1 + 50 x 3 = 200 + 200 + 150 = **550**.
4. 550 / 350 is about 1.57, so revenue is overstated by 57 percent. Nothing errored. The query ran and the answer looked like a number.

How you catch it: **row accounting**. Compare the row count before and after the join (3 became 6, which is a red flag for a column that lives at order level), and reconcile against a direct total at the right grain (350). In pandas this is `len(orders)`, `len(merged)`, then comparing sums. In SQL it is a second query that totals the same orders directly, and it must equal the grouped query.

### The ways to analyse with AI

- **Chat with a file upload.** You upload a CSV or Excel file to a chat that has code execution. It runs Python (usually pandas), shows tables and charts. Ask it first to describe the data: columns, types, row count, missing values, duplicates. Ask to see the code and the row counts after each step. Good for one-off files. Do not upload data your company forbids sharing ([[ai-safety-privacy-users]]).
- **Spreadsheet assistants.** AI inside Excel or Google Sheets that explains workbooks, writes formulas and builds pivot tables. Good when the audience lives in a spreadsheet. Ask it to explain every formula, and recompute a sample by hand.
- **Text-to-SQL on a database.** Give the database engine and version, the schema, the grain of each table, a few sample rows and the metric definitions, then the question. Connect only to a read-only replica or a role that can only SELECT. Read the query before running it, and add `LIMIT` while exploring.
- **Notebooks and coding agents.** Jupyter or an agent that edits scripts. Best when the analysis will be repeated or audited, because it leaves code you can re-run and review ([[agentic-coding-workflow]]).
- **Natural language in BI tools** (Tableau, Power BI, Looker). More consistent because metrics are predefined, but you inherit definitions you may not have read.

### Checks to make routine

1. **Row accounting**: rows in, after each filter and join, and out.
2. **Totals reconcile**: parts add up to the whole.
3. **Nulls and duplicates**: count them and decide on purpose how to treat them.
4. **Outliers**: look at min, max and median, not only the mean.
5. **Sample size**: an average of 8 rows is a story, not a result.
6. **Correlation is not causation**: replace "because" with "is associated with" unless the design supports causation.
7. **Many comparisons**: test 40 segments and about two will show p below 0.05 by chance alone.
8. **Time**: time zones, and the current month being incomplete.
9. **Charts**: axis starting point, units, and whether the chart type fits.

### How to spot it

- A total is higher than the number your finance team gives you: suspect fan-out or a wrong grain.
- The AI states a number with no code next to it: ask for the code and rerun it.
- A result has a causal story ("the campaign caused a 12 percent lift"): ask about a control group, seasonality and sample size.
- You cannot re-run the analysis next month: save the code, or you cannot defend it.
- The AI picked its own definition of a term like "active user": state the definition yourself.

## Core idea

### Why analysis with AI fails silently

A language model predicts plausible text. If you paste 5,000 rows into a chat and ask for the average, it may *estimate* rather than compute. The fix is **code execution**: the model writes a short program (Python, SQL, spreadsheet formula), a tool runs it, and the real result comes back. Numbers computed by code are only as wrong as the code, and code can be read. Rule one: **never accept a number that was not computed by a tool you can inspect**.

Terms:

- **Code execution tool**: a sandbox attached to the AI (such as an "analysis" or "code interpreter" feature) that runs Python on uploaded files.
- **Text-to-SQL**: translating a natural-language question into a SQL query, given the database schema.
- **Schema**: table names, column names, types and relationships. The single most important thing to give an AI before asking for SQL.
- **Grain**: what one row means (one order, one order line, one user per day). Wrong grain causes most wrong totals.
- **Fan-out**: a join that multiplies rows (one order joins to many lines), inflating sums.
- **Sanity check**: a quick test that a result is plausible (the total of regions equals the grand total).

### The modes of AI-assisted analysis

```mermaid
flowchart LR
  D["Your data"] --> M1["1. Chat with file upload"]
  D --> M2["2. Spreadsheet assistant"]
  D --> M3["3. Text-to-SQL on a database"]
  D --> M4["4. Notebook / coding agent"]
  D --> M5["5. BI tool natural language"]
  M1 --> V["Verify"]
  M2 --> V
  M3 --> V
  M4 --> V
  M5 --> V
  V --> R["Result you can defend"]
```

#### 1. Chat with file upload and code execution

**What it is.** Upload a CSV or Excel file to an AI chat app with code execution. It reads the file, runs Python (usually pandas), and shows tables and charts. The Academy tutorial "Create and edit files with Claude to eliminate hours of busy work" shows a survey CSV turned into several coordinated deliverables.

**How to use it well.** Ask it first to *describe* the data: columns, types, row count, missing values, duplicates. Then ask questions. Ask it to show the code and the intermediate row counts.

**Use when.** One-off analysis of a file up to a moderate size. **Limits.** File size and memory caps; you should not upload data your company forbids sharing (see [[ai-safety-privacy-users]]).

#### 2. Spreadsheet assistants

**What it is.** AI inside Excel or Google Sheets that explains workbooks, writes formulas, builds pivot tables and charts, and traces errors. Claude in Excel is one example; Copilot in Excel and Gemini in Sheets are others. Academy tutorials on Claude in Excel (headcount planning, revenue-model validation) show it mapping how tabs feed each other and finding broken references.

**Use when.** The data and the audience live in a spreadsheet, you need live formulas rather than static output, or you inherit a messy workbook. **Limits.** Large formula chains can be hard to verify; always spot-check against your own calculation.

Common formula tasks: `XLOOKUP`, `SUMIFS`, `COUNTIFS`, `INDEX/MATCH`, `UNIQUE`, `FILTER`, pivot tables. Ask the AI to *explain* every formula it writes.

#### 3. Text-to-SQL against a database

**What it is.** You give the schema (and sample rows), ask a question, and get a query.

**Best prompt shape.**

```text
Database: PostgreSQL 16.
Schema:
  customers(id, name, country, created_at)
  orders(id, customer_id, status, created_at, total_cents)
  order_items(id, order_id, product_id, qty, unit_price_cents)
Grain notes: one row per order in orders; many order_items per order.
Question: monthly revenue in 2026 from completed orders, by customer country.
Return the query, then explain each join and say what could inflate the totals.
```

**Safety.** Connect AI to a **read-only replica** or a role with SELECT only. Never give a model write access to production for exploratory work. Review the query before running; ask for `EXPLAIN` and add `LIMIT` while exploring. Indexing and plans are covered in [[backend/sql-indexes-queries]] and [[data-science/sql-for-data-science]].

#### 4. Notebooks and coding agents

**What it is.** Jupyter, or a coding agent that edits scripts and runs them on the project data. Best for multi-step, repeatable analysis: it leaves code you can re-run, commit and review.

**Use when.** The analysis will be repeated, shared, or must be auditable. See [[data-science/pandas-dataframes]] and [[agentic-coding-workflow]].

#### 5. Natural-language features in BI tools

**What it is.** Tableau, Power BI, Looker and similar tools let you type a question and get a chart. They are constrained by the tool's semantic model (defined metrics), which makes answers more consistent than raw text-to-SQL, but you inherit definitions you may not have read.

### Comparison

| Mode | Strength | Weakness | Best for | Verify by |
| --- | --- | --- | --- | --- |
| Chat + code execution | Fast, no setup | Size limits, data leaves your machine | One-off files | Read the code, compare counts |
| Spreadsheet assistant | Live formulas, familiar | Hidden formula errors | Business users, models | Recompute a sample by hand |
| Text-to-SQL | Works on the real source | Wrong joins, grain errors | Ad hoc questions | Row counts, `EXPLAIN`, cross-check totals |
| Notebook/agent | Reproducible | Needs coding comfort | Repeated analysis | Re-run from scratch |
| BI natural language | Governed metrics | Opaque definitions | Dashboards | Read metric definition |

### Statistical sanity checks

AI will happily compute a p-value on nonsense. Make these checks routine:

1. **Row accounting.** Rows in, rows after each filter/join, rows out. A join that grows the row count is fan-out.
2. **Totals reconcile.** Sum of parts equals the whole; revenue by month sums to yearly revenue.
3. **Missing and duplicate data.** Count nulls; find duplicate keys; decide on purpose how to treat them.
4. **Outliers.** Look at min, max, median and a histogram, not only the mean.
5. **Sample size and spread.** An average of 8 rows is a story, not a result. Ask for confidence intervals or at least the standard deviation.
6. **Correlation is not causation.** AI summaries love causal words; replace "because" with "is associated with" unless the design supports causation.
7. **Multiple comparisons.** Testing 40 segments and reporting the one with p < 0.05 is expected by chance. See [[data-science/inferential-statistics]].
8. **Simpson's paradox and selection effects.** A trend can reverse when you split by group; ask for the split.
9. **Time.** Check time zones, partial periods (the current month is incomplete) and seasonality.
10. **Charts.** Axis starting point, units, and whether the chart type fits (see [[data-science/data-visualization]]).

## Example

### Example 1: verify before trusting (pandas)

```python
import pandas as pd

orders = pd.read_csv("orders.csv", parse_dates=["created_at"])
items = pd.read_csv("order_items.csv")

print(len(orders), orders["id"].is_unique)          # row count and key uniqueness
print(orders.isna().sum())                           # nulls per column

merged = orders.merge(items, left_on="id", right_on="order_id", how="left")
print(len(orders), "->", len(merged))                # fan-out check: expected to grow

# WRONG: summing an order-level column after joining to line items
wrong = merged["total_cents"].sum()
# RIGHT: aggregate at the correct grain
right = orders["total_cents"].sum()
print(wrong / right)                                 # ratio > 1 shows the inflation
```

Expected output: the second print shows more rows after the merge, and the final ratio is above 1. This is the most common AI-generated error: summing an order-level number across item rows.

### Example 2: SQL with a reconciliation check

```sql
-- Monthly completed revenue by country (PostgreSQL)
SELECT date_trunc('month', o.created_at) AS month,
       c.country,
       SUM(o.total_cents) / 100.0        AS revenue
FROM orders o
JOIN customers c ON c.id = o.customer_id   -- one customer per order, no fan-out
WHERE o.status = 'completed'
  AND o.created_at >= '2026-01-01'
  AND o.created_at <  '2027-01-01'
GROUP BY 1, 2
ORDER BY 1, 2;

-- Reconciliation: this must equal the sum of the query above
SELECT SUM(total_cents) / 100.0
FROM orders
WHERE status = 'completed'
  AND created_at >= '2026-01-01' AND created_at < '2027-01-01';
```

If the two numbers differ, a join dropped or duplicated rows (for example customers with a NULL country are lost by an inner join on another table).

### Example 3: prompt that forces checking

```text
Analyse the attached sales.csv. Before any conclusions:
1. Print shape, dtypes, null counts, duplicate rows.
2. State what one row represents.
3. Show the code for every number you report.
4. After each merge or filter, print row counts.
5. List three ways your answer could be wrong, and test one of them.
Then answer: which region grew fastest quarter on quarter?
```

## Pitfalls

- Pasting data into a chat and trusting mental arithmetic. Demand code execution.
- Missing grain: summing order totals after joining to line items.
- Giving write-capable database credentials to an AI tool.
- Uploading customer or employee data your policy forbids sharing; anonymise or aggregate first.
- Letting the model choose a metric definition ("active user") silently. State definitions.
- Accepting a pretty chart with a truncated axis or mixed units.
- Treating a fitted trendline or p-value as meaningful without checking sample size and assumptions.
- Not saving the code: if you cannot re-run it next month, you cannot defend it.

> **Note:** The Anthropic Academy use case "Verify statistics from raw data" recommends opening the real workbook rather than relying on the chat preview, because formulas and calculation notes live in the file. The general lesson: inspect the artefact, not the summary.

## Revision questions

<details>
<summary>Why is code execution essential when analysing data with an LLM?</summary>

Without it the model predicts digits and may approximate or invent results. With it, a program computes the numbers on the real file, and the code can be read and re-run. Treat any number not produced by an inspectable tool as unverified.

</details>

<details>
<summary>What is join fan-out and how do you detect it?</summary>

A one-to-many join repeats the "one" side's rows, so summing its columns overstates totals. Detect it by comparing row counts before and after the join and by reconciling the final total against a direct aggregate at the correct grain.

</details>

<details>
<summary>How would you safely let an AI tool query a production database?</summary>

Use a read-only role on a replica, restrict visible schemas and tables, set statement timeouts and row limits, log queries, review generated SQL before execution, and never allow DDL or DML. Mask sensitive columns.

</details>

<details>
<summary>An AI reports that a campaign "caused" a 12 percent sales lift. What do you check?</summary>

Whether there was a control group or randomisation, seasonality and other concurrent changes, sample size and variance, and whether the lift survives a significance test. Without a causal design, report association and not causation.

</details>

<details>
<summary>What context should you give an AI before asking it to write SQL?</summary>

The database engine and version, table schemas with keys, the grain of each table, some sample rows, metric definitions, and the exact period and filters. Also ask it to state assumptions.

</details>

## Related

- [[data-science/sql-for-data-science]] for SQL fundamentals the AI is writing for you
- [[backend/sql-indexes-queries]] for reading query plans
- [[data-science/pandas-dataframes]] for the code behind most chat analyses
- [[data-science/data-visualization]] for choosing honest charts
- [[data-science/inferential-statistics]] for the statistics checks
- [[ai-safety-privacy-users]] for what data may be uploaded
- [[ai-engineering/tool-use]] for how code execution is wired up
- [[ai-research-workflows]] for verifying claims from sources
