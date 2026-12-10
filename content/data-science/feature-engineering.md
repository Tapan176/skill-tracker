---
title: "Feature engineering"
summary: "Turning raw columns into inputs a model can learn from: encoding categories, scaling, log transforms, binning, interactions, date and text features, and avoiding data leakage by fitting every transform on training data only."
parent: null
order: 60
level: intermediate
tags: [features]
updated: 2026-12-09
sources:
  - https://scikit-learn.org/stable/modules/preprocessing.html
  - https://scikit-learn.org/stable/modules/compose.html
  - https://scikit-learn.org/stable/modules/feature_extraction.html
  - https://scikit-learn.org/stable/modules/generated/sklearn.preprocessing.TargetEncoder.html
  - https://scikit-learn.org/stable/common_pitfalls.html
  - https://pandas.pydata.org/docs/reference/api/pandas.get_dummies.html
---

## TL;DR

A **feature** is an input column a model uses to make predictions. **Feature engineering** is creating and transforming features so the patterns in the data become easy for the model to find: turning categories into numbers, putting numbers on comparable scales, taming skewed values with logs, extracting parts of dates, combining columns into ratios. The golden rule is to avoid **data leakage**: every transform that learns something from data (a mean, a category list, a scale) must be fitted on the training data only, which scikit-learn pipelines do for you.

## Explained simply

### The problem, before any jargon

A machine learning model only sees numbers, and it only sees what you hand it. Raw data is rarely in a helpful form. A timestamp like `2026-03-07 21:40` is just a big number to a model; it cannot tell on its own that this is a Saturday evening. A city name is text, which most models cannot use at all. An order total of 400 next to totals of 12 and 30 can drown out everything else.

**Feature engineering** is reshaping raw columns into inputs that make the real pattern easy to find. A **feature** is one input column the model uses. The **target** (or **label**) is the column you want to predict, such as "will this delivery be late?". Good features often improve a model more than switching to a fancier algorithm.

There is one big trap that comes with it: accidentally letting the answer leak into the inputs. That is covered after the walkthrough.

### The picture to keep in your head

You are training a new employee to guess which delivery orders will arrive late.

- You could hand them raw records: a timestamp, an address, a weight in grams. Or you could hand them facts like "Friday evening", "rural area", "heavy parcel", "driver has 12 other stops". Same information, but the second version makes the pattern obvious. Preparing that second version for a model is feature engineering.
- Translating a city name into checkboxes ("Lisbon: yes/no, Porto: yes/no") is **encoding** a **categorical** feature (one whose values are labels, not quantities). One checkbox column per category is **one-hot encoding**.
- Converting distances in metres and weights in tonnes onto comparable scales so neither shouts over the other is **scaling**.
- Now the trap. Suppose that in last month's records, late parcels were moved into red envelopes after they arrived late. The employee studies the records, notices "red means late", and scores perfectly. On their first real day no envelope is red yet, and they are useless. That is **data leakage**: information in the training data that would not exist at the moment you make a real prediction.

### Step by step: one order becomes model-ready

Raw row: ordered at `2026-03-07 21:40`, city `Porto`, 3 items, total 45.0.

1. **Day of week**: 7 March 2026 is a Saturday. With Monday = 0, `dow = 5`, so `is_weekend = True`.
2. **Hour**: 21. Hours are circular (23:00 is right next to 00:00), but the plain numbers 23 and 0 look far apart. So place the hour on a circle: `sin(2π × 21 / 24) = -0.707` and `cos(2π × 21 / 24) = 0.707`. Hour 23 gives (-0.259, 0.966) and hour 0 gives (0, 1), which are close, as they should be. This is **cyclical encoding**.
3. **Ratio**: `total / items = 45 / 3 = 15.0`, the average item price. A ratio often captures what actually matters better than either column alone.
4. **Log transform**: money is usually **right-skewed** (many small values, a few huge ones). `log(1 + 45) = 3.829`. In the same dataset an order of 400 becomes 5.994, so a raw spread of 12 to 400 (33 times) shrinks to 2.6 to 6.0.
5. **Binning**: 3 items falls in the range "more than 1, up to 4", labelled `small`.
6. **One-hot city**: the cities seen in training are Faro, Lisbon and Porto, so this row gets `city_Faro = 0, city_Lisbon = 0, city_Porto = 1`.

One raw row of four values became a dozen numbers, each telling the model something a human expert would look at.

### Step by step: scaling without peeking

**Standard scaling** turns a number into "how many standard deviations from the average": `(x - mean) / std`. The question is: whose average?

Training ages, after filling one missing age with the training median of 30, are 20, 30, 30 and 50. Their mean is 32.5 and their standard deviation is 10.897. A test customer aged 40 becomes `(40 - 32.5) / 10.897 = 0.688`.

The rule: the mean and standard deviation are **learned** from training data only (this is called **fitting**), then **applied** unchanged to test and production data (called **transforming**). If you had computed the mean over training and test rows together, the model's preparation would already contain a little information from the test set, and your evaluation score would be slightly too optimistic. scikit-learn's `Pipeline` enforces fit-on-train for you, even inside cross-validation.

### The leak that fools people: target encoding

Some categories have thousands of values, like zip codes. One-hot would create thousands of columns. **Target encoding** instead replaces each category with the average target for that category, for example the churn rate per zip code.

Tiny case: zip A has two customers with churned = 1 and 0; zip B has one customer with churned = 1.

| Row | Zip | Churned | Naive encoding (mean of all rows in zip) |
| --- | --- | --- | --- |
| 1 | A | 1 | 0.5 |
| 2 | A | 0 | 0.5 |
| 3 | B | 1 | 1.0 |

Row 3's feature is 1.0 only because its own answer is the only data point for zip B. The feature literally contains the label. With many rare categories, a model learns "copy this column" and looks brilliant in training. This topic's example shows it on random data: a target with no real signal still correlates about 0.5 with the naive encoding.

The fix is **out-of-fold** encoding: split the training rows into groups (folds), and encode each group using averages computed from the other groups only, so no row ever sees its own label. scikit-learn's `TargetEncoder` does this automatically.

### The encodings in one sentence each

- **One-hot**: one 0/1 column per category; best for a few dozen categories at most.
- **Ordinal**: categories numbered 0, 1, 2; only honest when there is a real order (small, medium, large).
- **Target**: category replaced by its average target; powerful for many categories, but must be out-of-fold.
- **Frequency**: category replaced by how often it appears; a quick baseline.

Tree-based models (random forests, gradient boosting) do not need scaling, but still benefit from good ratios and date parts. Linear models and distance-based models need scaling and explicit combinations.

### How to spot problems

- A validation score that looks too good to be true usually is: hunt for leakage.
- For every feature ask: "would I know this at the moment of prediction?" A refund status when predicting fraud fails that test.
- Any scaler, imputer or encoder fitted before the train/test split is contaminated.
- An ID column with millions of values lets the model memorise individuals; drop it or group it.
- Training and test data with different one-hot columns means `get_dummies` was run separately on each.

## Core idea

### Why models need engineered features

Most models only understand numbers, and each has blind spots:

- A **linear model** (such as linear or logistic regression) can only add up `weight x feature`. It cannot discover on its own that "price per item" matters, or that hour 23 is next to hour 0.
- **Distance-based models** (k-nearest neighbours, SVMs, k-means) and models trained with **gradient descent** (neural networks, regularised linear models) are distorted when one feature is measured in thousands and another in fractions.
- **Tree-based models** (decision trees, random forests, gradient boosting) are not affected by scaling and find many interactions themselves, but still benefit from good domain features such as ratios and time since last event.

Good features encode **domain knowledge**: what a human expert would look at. They often improve a model more than switching algorithms.

### The vocabulary

- **Raw feature**: a column as it arrives.
- **Numeric** (continuous like price, or discrete like counts) vs **categorical** (labels like city). Categorical features are **nominal** (no order: city) or **ordinal** (ordered: small < medium < large).
- **Cardinality**: number of distinct categories. "Country" might have 200; "user_id" millions.
- **Target** (or **label**): the column you predict. Features must never contain information about it that would not be available at prediction time.

### Encoding categorical features

| Encoding | How it works | Good for | Watch out |
| --- | --- | --- | --- |
| **One-hot** | one 0/1 column per category | nominal, low cardinality (< ~50) | many columns for high cardinality; unseen categories at prediction time |
| **Ordinal** | categories mapped to 0, 1, 2... | truly ordered categories; tree models | implies order and equal spacing to linear models |
| **Target encoding** | replace category with the mean target for that category | high cardinality | leaks the target unless computed out-of-fold |
| **Frequency / count** | replace category with how often it occurs | high cardinality, quick baseline | different categories can collide on the same count |
| **Hashing** | hash category names into a fixed number of columns | huge, open-ended vocabularies | collisions; features not interpretable |

In scikit-learn: `OneHotEncoder(handle_unknown="ignore")` turns an unseen category into all zeros instead of crashing; `OrdinalEncoder(categories=[["S","M","L"]])` sets an explicit order; `TargetEncoder` (added in scikit-learn 1.3) does target encoding with internal cross-fitting, as explained below. `min_frequency=` / `max_categories=` on `OneHotEncoder` group rare categories into one "infrequent" column.

### Scaling numeric features

**Scaling** puts features on comparable ranges.

| Scaler | Formula | Result | Use when |
| --- | --- | --- | --- |
| `StandardScaler` | (x - mean) / standard deviation | mean 0, std 1 (a **z-score**) | default for linear models, SVMs, neural nets |
| `MinMaxScaler` | (x - min) / (max - min) | range [0, 1] | bounded inputs, e.g. pixel values |
| `RobustScaler` | (x - median) / IQR | centred, outliers have less pull | data with outliers |

Tree models do not need scaling. Scaling does not change the shape of a distribution; it only shifts and stretches it.

### Transforming skewed values

Money, counts and durations are usually **right-skewed**: many small values, a few huge ones. A **log transform** (`np.log1p(x)`, which is log(1 + x) and handles zeros) compresses the tail, so the model is not dominated by extremes and multiplicative effects become additive. `PowerTransformer` (Yeo-Johnson or Box-Cox) finds a transform automatically. **Clipping** (also called **winsorising**) caps values at a chosen percentile.

### Binning

**Binning** (or **discretisation**) turns a number into ranges: age 0-17, 18-34, 35-54, 55+. It can capture non-linear effects for linear models and makes results easier to explain, but it throws information away (age 34 and 35 land in different bins). Use `pd.cut` (fixed edges), `pd.qcut` (equal-sized groups by quantile) or `KBinsDiscretizer`.

### Interactions and ratios

An **interaction** feature combines two features, for example `price x quantity` or `is_weekend AND is_evening`. A **ratio** such as `total / items` (average item price) or `debt / income` often captures what actually matters. Linear models need these written out explicitly; `PolynomialFeatures` generates all products automatically, but the count grows fast.

### Date and time features

A raw timestamp is almost useless to a model. Extract parts that drive behaviour:

- calendar parts: year, month, day of week, hour, is_weekend, is_holiday
- elapsed time: days since signup, days since last purchase (**recency**)
- **cyclical encoding**: hour, day of week and month are circular (23:00 is close to 00:00). Encoding them as `sin(2 pi x / period)` and `cos(2 pi x / period)` puts them on a circle so neighbours stay close.

Never create features that use information from after the moment of prediction, such as "total purchases this month" when predicting on day 5.

### Text features

The simplest way to use text is the **bag of words**: count how often each word appears, ignoring order (`CountVectorizer`). **TF-IDF** (term frequency x inverse document frequency, `TfidfVectorizer`) down-weights words that appear in almost every document ("the", "order") so distinctive words stand out. Simple extra features help too: length, number of exclamation marks, contains a URL. Modern alternatives use **embeddings** from language models; see [[nlp-and-transformers]].

### Data leakage

**Data leakage** happens when information that would not be available at prediction time sneaks into training. The model looks great in evaluation and fails in production. Two main kinds:

1. **Target leakage**: a feature is a consequence of the target. Predicting "will churn" with a feature "cancellation_reason" (only filled after churning).
2. **Train-test contamination**: a transform is fitted on all data before splitting, so the training process "sees" test rows. Scaling with the global mean, imputing with the global median, target-encoding with all labels, or selecting features using the full dataset.

```mermaid
flowchart LR
  A[Raw data] --> B{"Split first"}
  B --> C[Training set]
  B --> D[Test set]
  C --> E["fit: learn means, categories, scales"]
  E --> F["transform training data"]
  E -->|"same learned values"| G["transform test data"]
  D --> G
  F --> H[Train model]
  G --> I[Evaluate model]
```

The **fit / transform** split is how scikit-learn prevents contamination. `fit` learns parameters (the mean, the list of categories) from training data. `transform` applies them to any data. A **`Pipeline`** chains the steps so that inside cross-validation each fold refits them on its own training part. Details in [[scikit-learn]].

**Target encoding** is the most leakage-prone technique. If you replace each category with the mean target of all rows in that category, each row's own label is part of its feature. For rare categories that is nearly the answer itself. The fix is **out-of-fold** (cross-fitted) encoding: split training data into k folds and encode each fold using means learned from the other folds. scikit-learn's `TargetEncoder.fit_transform` does exactly this, and also **smooths** rare categories towards the overall mean. Example 3 below shows the leak in numbers.

## Example

Examples 1 and 3 need only pandas and NumPy and were run with pandas 3.0. Example 2 uses scikit-learn (`pip install scikit-learn`, 1.4 or newer); its output values were computed by hand from the formulas above.

### 1. Simple: hand-made features with pandas

```python
import numpy as np
import pandas as pd

df = pd.DataFrame({
    "order_ts": pd.to_datetime(["2026-03-06 09:15", "2026-03-07 21:40",
                                "2026-03-09 13:05", "2026-03-14 23:55"]),
    "city": ["Lisbon", "Porto", "Lisbon", "Faro"],
    "items": [1, 3, 2, 8],
    "total": [12.0, 45.0, 30.0, 400.0],
})

df["dow"] = df["order_ts"].dt.dayofweek          # Monday=0 ... Sunday=6
df["is_weekend"] = df["dow"] >= 5
df["hour"] = df["order_ts"].dt.hour
df["hour_sin"] = np.sin(2 * np.pi * df["hour"] / 24).round(3)   # cyclical: 23h is near 0h
df["hour_cos"] = np.cos(2 * np.pi * df["hour"] / 24).round(3)
df["avg_item_price"] = df["total"] / df["items"]                # ratio feature
df["log_total"] = np.log1p(df["total"]).round(3)                # tame the 400 outlier
df["size_band"] = pd.cut(df["items"], bins=[0, 1, 4, np.inf],
                         labels=["single", "small", "large"])   # bins are (0,1], (1,4], (4,inf]

out = pd.get_dummies(df.drop(columns="order_ts"), columns=["city"], dtype=int)  # one-hot
print(out.to_string())
```

```text
   items  total  dow  is_weekend  hour  hour_sin  hour_cos  avg_item_price  log_total size_band  city_Faro  city_Lisbon  city_Porto
0      1   12.0    4       False     9     0.707    -0.707            12.0      2.565    single          0            1           0
1      3   45.0    5        True    21    -0.707     0.707            15.0      3.829     small          0            0           1
2      2   30.0    0       False    13    -0.259    -0.966            15.0      3.434     small          0            1           0
3      8  400.0    5        True    23    -0.259     0.966            50.0      5.994     large          1            0           0
```

Notice that the raw `total` ranges from 12 to 400 (33x), but `log_total` ranges from 2.6 to 6.0. `get_dummies` is fine for exploration, but it learns categories from whatever data you pass it, so the training and test sets can end up with different columns. For models, use scikit-learn's encoder instead (next example).

### 2. Typical: a leakage-safe preprocessor with ColumnTransformer

A **`ColumnTransformer`** applies different pipelines to different columns and glues the results together.

```python
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

train = pd.DataFrame({"age": [20, 30, np.nan, 50],
                      "city": ["Lisbon", "Porto", "Lisbon", np.nan]})
test = pd.DataFrame({"age": [40], "city": ["Faro"]})   # Faro never seen in training

numeric = Pipeline([
    ("impute", SimpleImputer(strategy="median")),     # learns median = 30 from train
    ("scale", StandardScaler()),                      # learns mean 32.5, std 10.897
])
categorical = Pipeline([
    ("impute", SimpleImputer(strategy="most_frequent")),          # learns "Lisbon"
    ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
])
pre = ColumnTransformer([
    ("num", numeric, ["age"]),
    ("cat", categorical, ["city"]),
]).set_output(transform="pandas")                      # DataFrame out, with names

print(pre.fit_transform(train).round(3))   # fit on TRAIN only
print(pre.transform(test).round(3))        # reuse what was learned
```

```text
   num__age  cat__city_Lisbon  cat__city_Porto
0    -1.147               1.0              0.0
1    -0.229               0.0              1.0
2    -0.229               1.0              0.0
3     1.606               1.0              0.0
   num__age  cat__city_Lisbon  cat__city_Porto
0     0.688               0.0              0.0
```

How the numbers arise: the missing age becomes the training median 30, so ages are [20, 30, 30, 50] with mean 32.5 and standard deviation 10.897 (scikit-learn uses the population formula). Test age 40 becomes (40 - 32.5) / 10.897 = 0.688, using the *training* statistics. The unseen city Faro becomes all zeros instead of an error. Column names are prefixed with the transformer name (`num__`, `cat__`).

### 3. Real-world: proof that naive target encoding leaks

Here the target is pure noise, so `zip_code` cannot genuinely predict it. Watch what naive target encoding claims.

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(0)
n = 2_000
df = pd.DataFrame({
    "zip_code": rng.integers(0, 500, n),   # 500 categories, about 4 rows each
    "churned": rng.integers(0, 2, n),      # random target: zip_code has NO real signal
})

# WRONG: mean target per category over all rows, including the row's own label
df["te_leaky"] = df.groupby("zip_code")["churned"].transform("mean")
print("leaky corr:", round(df["te_leaky"].corr(df["churned"]), 3))

# RIGHT: out-of-fold. Each row is encoded with means learned from the OTHER folds
df["fold"] = rng.integers(0, 5, n)
df["te_oof"] = np.nan
for k in range(5):
    is_k = df["fold"] == k
    train = df[~is_k]
    means = train.groupby("zip_code")["churned"].mean()
    df.loc[is_k, "te_oof"] = (df.loc[is_k, "zip_code"].map(means)
                              .fillna(train["churned"].mean()))  # unseen zip: overall rate
print("out-of-fold corr:", round(df["te_oof"].corr(df["churned"]), 3))
```

```text
leaky corr: 0.497
out-of-fold corr: 0.01
```

The leaky feature correlates 0.5 with a random target because, with only about 4 rows per zip code, each row's own label is a quarter of its "encoding". A model would love this feature in training and get nothing from it on new data. Out-of-fold encoding correctly shows no signal. In practice use `sklearn.preprocessing.TargetEncoder` inside a pipeline: its `fit_transform` cross-fits like this automatically, and `transform` on new data uses means from the whole training set.

## Pitfalls

- **Fitting transforms before splitting.** Scaling, imputing or encoding on the full dataset contaminates the test set. Split first, then fit inside a `Pipeline`.
- **Target leakage through "future" columns.** Features recorded after the outcome (refund status when predicting fraud, discharge notes when predicting readmission) make models look perfect. For every feature ask: "would I know this at the moment of prediction?"
- **One-hot encoding high-cardinality IDs.** A one-hot `user_id` creates millions of columns and lets the model memorise individuals. Drop IDs, or use frequency or cross-fitted target encoding on meaningful groupings.
- **Ordinal-encoding nominal categories for linear models.** Lisbon=0, Porto=1, Faro=2 tells a linear model that Faro is "twice" Porto. Use one-hot for linear models; ordinal is fine for trees.
- **`get_dummies` on train and test separately.** Different categories produce different columns and silently misaligned features. Use `OneHotEncoder` fitted on train with `handle_unknown="ignore"`.
- **Scaling the target or features inconsistently at prediction time.** If you log-transform the target, transform predictions back (`np.expm1`), or use `TransformedTargetRegressor` to do it for you.
- **Creating hundreds of features without validation.** More features means more chance of overfitting and slower models. Add features in small groups and keep only those that improve cross-validated scores.
- **Treating cyclical values as linear.** Month 12 and month 1 are neighbours. Use sine/cosine encoding or one-hot for small cycles.

> **Note:** Anything that learns from data, including imputers, scalers, encoders and feature selection, must be fitted on training data only. Put it all in a scikit-learn `Pipeline` and the library enforces this for you, even inside cross-validation.

## Revision questions

<details>
<summary>What is the difference between one-hot and ordinal encoding, and when is each appropriate?</summary>

One-hot creates one 0/1 column per category with no implied order; use it for nominal categories, especially with linear models. Ordinal maps categories to integers; use it for truly ordered categories, or with tree models that can split on any threshold.

</details>

<details>
<summary>Why do linear models and k-nearest neighbours need scaling, but random forests do not?</summary>

Linear models with regularisation and distance-based models are affected by the numeric size of each feature, so a feature in thousands dominates one in fractions. Tree splits only compare a feature with a threshold, so stretching the feature does not change which split is best.

</details>

<details>
<summary>What would happen if you fitted a StandardScaler on the full dataset and then split into train and test?</summary>

The mean and standard deviation would include test rows, so information from the test set leaks into training. The effect is often small for scaling but the evaluation is no longer clean, and for stronger transforms like target encoding or feature selection the bias can be large.

</details>

<details>
<summary>Why encode hour of day with sine and cosine?</summary>

Hour is circular: 23 and 0 are one hour apart, but as plain numbers they are 23 apart. Sine and cosine place hours on a circle so that close times have close feature values.

</details>

<details>
<summary>Why is naive target encoding dangerous, and how does out-of-fold encoding fix it?</summary>

Each row's own target value contributes to its encoded feature, which is almost the answer for rare categories, so training looks great and new data does not. Out-of-fold encoding computes each row's value from other folds only, so the row's own label is never used.

</details>

<details>
<summary>Practical: write pandas code to add `days_since_signup` to `df`, given datetime columns `signup_date` and `order_date`.</summary>

```python
df["days_since_signup"] = (df["order_date"] - df["signup_date"]).dt.days
```

</details>

## Related

- [[data-wrangling]]
- [[eda]]
- [[scikit-learn]]
- [[ml-fundamentals]]
- [[model-evaluation]]
- [[nlp-and-transformers]]
