#!/usr/bin/env python3
"""Generate dashboard-realistic synthetic campaign CSVs.

The generator reads the confidential raw TikTok and Facebook CSVs, learns only
aggregate trend and distribution patterns, then emits synthetic demo data with
fictional brands, shifted dates, sanitized headers, and perturbed metrics.
"""

from __future__ import annotations

import argparse
import csv
import math
import random
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from statistics import mean, pstdev
from typing import Iterable


MONTH_ABBR = {
    1: "JAN",
    2: "FEB",
    3: "MAR",
    4: "APR",
    5: "MAY",
    6: "JUN",
    7: "JUL",
    8: "AUG",
    9: "SEP",
    10: "OCT",
    11: "NOV",
    12: "DEC",
}


FICTIONAL_BRANDS = [
    "AURELIA SKIN",
    "SOLARA BEAUTY",
    "LUMEN LABS",
    "VELORA PARIS",
    "MIRAI GLOW",
    "NOIR BLOOM",
    "CALMIA DERMA",
    "ORCHID HOUR",
    "SUNDAY VEIL",
    "ECLAT STUDIO",
    "IVORY RAIN",
    "SERENE COAST",
]

TT_CAMPAIGN_TYPES = [
    "SKINCARE HERO",
    "SUN VEIL",
    "GLOW BOOST",
    "SERUM DROP",
    "ROUTINE EDU",
    "KOL STORY",
    "EVENT TEASER",
    "LAUNCH WAVE",
    "BEAUTY TRIAL",
    "DISCOVERY SET",
    "PREMIUM CARE",
    "CITY POPUP",
]

FB_CAMPAIGN_TYPES = [
    "CORE BEAUTY",
    "YOUNG GLOW",
    "PREMIUM SKIN",
    "SUNCARE PUSH",
    "FRAGRANCE DISCOVERY",
    "MAKEUP LOOK",
    "EVENT LEAD",
    "COMMUNITY BOOST",
    "ROUTINE EDUCATION",
    "SHOPPER REMARKETING",
    "LAUNCH SUPPORT",
    "LOYALTY CARE",
]

CREATIVE_THEMES = [
    "HYDRAGLOW",
    "SUNSHIELD",
    "SERUMRITUAL",
    "NIGHTREPAIR",
    "CITYPOPUP",
    "GLOWQUIZ",
    "KOLSTORY",
    "TEXTURETEST",
    "ROUTINEHACK",
    "LAUNCHFILM",
    "MORNINGCARE",
    "BEAUTYTALK",
    "FRAGRANCEEDIT",
    "MAKEUPMATCH",
    "CALMSKIN",
    "TRAVELKIT",
]

CREATIVE_FORMATS = {
    "TT": ["Video", "Video", "Video", "SparkVideo", "CreatorCut", "Bumper"],
    "FB": ["VIDEO", "SINGLEIMAGE", "MULTIPHOTO", "CAROUSEL", "REELS", "COLLECTION"],
}


@dataclass(frozen=True)
class PlatformConfig:
    code: str
    source_name: str
    clean_name: str
    compat_name: str
    columns: list[str]
    spend_col: str
    click_col: str
    video_cols: list[str]
    campaign_types: list[str]


PLATFORMS = [
    PlatformConfig(
        code="TT",
        source_name="Data For Dashboard - RAW_TT.csv",
        clean_name="Data For Dashboard - DUMMY_TT.csv",
        compat_name="Data For Dashboard - DUMMY_TT_COMPAT.csv",
        columns=[
            "Brand",
            "Objective Edited",
            "Creative Name",
            "Camp Type",
            "Month",
            "Day",
            "Net cost",
            "Impressions",
            "Clicks",
            "View 6s",
            "View 15s",
            "Paid Follows",
        ],
        spend_col="Net cost",
        click_col="Clicks",
        video_cols=["View 6s", "View 15s"],
        campaign_types=TT_CAMPAIGN_TYPES,
    ),
    PlatformConfig(
        code="FB",
        source_name="Data For Dashboard - RAW_FB.csv",
        clean_name="Data For Dashboard - DUMMY_FB.csv",
        compat_name="Data For Dashboard - DUMMY_FB_COMPAT.csv",
        columns=[
            "Brand",
            "Objective Edited",
            "Creative Name",
            "Camp Type",
            "Month",
            "Day",
            "Amount Spent",
            "Impressions",
            "Link Clicks",
            "Post Engagement",
            "ThruPlays",
            "Messaging Conversations Started",
            "Page Likes",
        ],
        spend_col="Amount Spent",
        click_col="Link Clicks",
        video_cols=["ThruPlays"],
        campaign_types=FB_CAMPAIGN_TYPES,
    ),
]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate synthetic campaign CSVs for dashboard demos."
    )
    parser.add_argument("--input-dir", default=".", help="Folder containing raw CSVs.")
    parser.add_argument(
        "--output-dir", default="dummy_data", help="Folder for generated outputs."
    )
    parser.add_argument("--seed", type=int, default=20260527, help="Random seed.")
    parser.add_argument(
        "--date-shift-days",
        type=int,
        default=364,
        help="Days to shift source dates while preserving weekday rhythm.",
    )
    return parser.parse_args()


def to_number(value: str | None) -> float | None:
    text = (value or "").replace(",", "").strip()
    if not text:
        return None
    try:
        return float(text)
    except ValueError:
        return None


def read_source(path: Path, columns: list[str]) -> tuple[list[str], list[dict[str, str]]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.reader(handle)
        header = next(reader)
        rows: list[dict[str, str]] = []
        for raw in reader:
            if not raw or not raw[0].strip():
                continue
            padded = raw + [""] * max(0, len(columns) - len(raw))
            rows.append({col: padded[index].strip() for index, col in enumerate(columns)})
    return header, rows


def write_csv(path: Path, header: list[str], rows: list[list[str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(rows)


def shifted_month_label(day: datetime) -> str:
    return f"{day.month:02d}.{MONTH_ABBR[day.month]}"


def grouped_values(
    rows: list[dict[str, str]], metric: str, group_cols: Iterable[str]
) -> dict[tuple[str, ...], list[float]]:
    groups: dict[tuple[str, ...], list[float]] = defaultdict(list)
    for row in rows:
        value = to_number(row.get(metric))
        if value is None:
            continue
        key = tuple(row.get(col, "") for col in group_cols)
        groups[key].append(max(0.0, value))
    return groups


def positive_log_params(values: list[float]) -> tuple[float, float]:
    positive = [math.log(max(1.0, value)) for value in values if value > 0]
    if not positive:
        return math.log(1000.0), 1.0
    if len(positive) == 1:
        return positive[0], 0.75
    return mean(positive), min(1.65, max(0.35, pstdev(positive)))


def ratio_log_params(values: list[float], floor: float) -> tuple[float, float]:
    positive = [math.log(max(floor, value)) for value in values if value > 0]
    if not positive:
        return math.log(floor), 1.0
    if len(positive) == 1:
        return positive[0], 0.75
    return mean(positive), min(1.7, max(0.3, pstdev(positive)))


def sample_metric(
    rng: random.Random,
    metric: str,
    source_row: dict[str, str],
    group_stats: dict[str, dict[tuple[str, ...], list[float]]],
    global_stats: dict[str, list[float]],
) -> float:
    month_key = (source_row.get("Month", ""), source_row.get("Objective Edited", ""))
    objective_key = (source_row.get("Objective Edited", ""),)
    month_only_key = (source_row.get("Month", ""),)

    values = (
        group_stats[metric].get(month_key)
        or group_stats[metric].get(objective_key)
        or group_stats[metric].get(month_only_key)
        or global_stats[metric]
    )
    mu, sigma = positive_log_params(values)
    sampled = rng.lognormvariate(mu, sigma)
    return max(0.0, sampled * rng.uniform(0.72, 1.34))


def build_group_stats(
    rows: list[dict[str, str]], metric_cols: list[str]
) -> tuple[dict[str, dict[tuple[str, ...], list[float]]], dict[str, list[float]]]:
    group_stats: dict[str, dict[tuple[str, ...], list[float]]] = {}
    global_stats: dict[str, list[float]] = {}
    for metric in metric_cols:
        grouped: dict[tuple[str, ...], list[float]] = defaultdict(list)
        for keys in (("Month", "Objective Edited"), ("Objective Edited",), ("Month",)):
            for key, values in grouped_values(rows, metric, keys).items():
                grouped[key].extend(values)
        group_stats[metric] = grouped
        global_stats[metric] = [
            value
            for row in rows
            if (value := to_number(row.get(metric))) is not None and value >= 0
        ] or [0.0]
    return group_stats, global_stats


def add_grouped_ratio(
    target: dict[tuple[str, ...], list[float]],
    row: dict[str, str],
    value: float,
) -> None:
    for key in (
        (row.get("Month", ""), row.get("Objective Edited", "")),
        (row.get("Objective Edited", ""),),
        (row.get("Month", ""),),
    ):
        target[key].append(value)


def build_ratio_stats(
    rows: list[dict[str, str]], config: PlatformConfig, metric_cols: list[str]
) -> tuple[dict[str, dict[tuple[str, ...], list[float]]], dict[str, list[float]]]:
    ratio_stats: dict[str, dict[tuple[str, ...], list[float]]] = {
        "__CPM__": defaultdict(list)
    }
    global_ratios: dict[str, list[float]] = {"__CPM__": []}

    for metric in metric_cols:
        if metric not in {config.spend_col, "Impressions"}:
            ratio_stats[metric] = defaultdict(list)
            global_ratios[metric] = []

    for row in rows:
        spend = to_number(row.get(config.spend_col))
        impressions = to_number(row.get("Impressions"))
        if spend is not None and impressions and impressions > 0:
            cpm = max(1.0, spend / impressions * 1000)
            add_grouped_ratio(ratio_stats["__CPM__"], row, cpm)
            global_ratios["__CPM__"].append(cpm)

        if not impressions or impressions <= 0:
            continue

        for metric in metric_cols:
            if metric in {config.spend_col, "Impressions"}:
                continue
            value = to_number(row.get(metric))
            if value is None:
                continue
            rate = max(0.0, value / impressions)
            add_grouped_ratio(ratio_stats[metric], row, rate)
            global_ratios[metric].append(rate)

    if not global_ratios["__CPM__"]:
        global_ratios["__CPM__"] = [10000.0]
    for metric in metric_cols:
        if metric not in {config.spend_col, "Impressions"} and not global_ratios[metric]:
            global_ratios[metric] = [0.0]
    return ratio_stats, global_ratios


def sample_ratio(
    rng: random.Random,
    metric: str,
    source_row: dict[str, str],
    ratio_stats: dict[str, dict[tuple[str, ...], list[float]]],
    global_ratios: dict[str, list[float]],
) -> float:
    month_key = (source_row.get("Month", ""), source_row.get("Objective Edited", ""))
    objective_key = (source_row.get("Objective Edited", ""),)
    month_only_key = (source_row.get("Month", ""),)
    values = (
        ratio_stats[metric].get(month_key)
        or ratio_stats[metric].get(objective_key)
        or ratio_stats[metric].get(month_only_key)
        or global_ratios[metric]
    )

    if metric == "__CPM__":
        mu, sigma = ratio_log_params(values, 500.0)
        return min(220000.0, max(1200.0, rng.lognormvariate(mu, sigma) * rng.uniform(0.75, 1.28)))

    zero_rate = sum(1 for value in values if value <= 0) / max(1, len(values))
    if rng.random() < min(0.92, zero_rate * rng.uniform(0.78, 1.12)):
        return 0.0

    caps = {
        "Clicks": 0.22,
        "Link Clicks": 0.22,
        "View 6s": 0.88,
        "View 15s": 0.68,
        "ThruPlays": 0.68,
        "Post Engagement": 0.82,
        "Messaging Conversations Started": 0.08,
        "Page Likes": 0.12,
        "Paid Follows": 0.08,
    }
    mu, sigma = ratio_log_params(values, 0.000001)
    sampled = rng.lognormvariate(mu, sigma) * rng.uniform(0.62, 1.45)
    return min(caps.get(metric, 0.75), max(0.0, sampled))


def nonempty_rates(rows: list[dict[str, str]], metric_cols: list[str]) -> dict[str, dict[str, float]]:
    rates: dict[str, dict[str, float]] = {}
    objectives = sorted({row.get("Objective Edited", "") for row in rows})
    for metric in metric_cols:
        metric_rates: dict[str, float] = {}
        for objective in objectives:
            subset = [row for row in rows if row.get("Objective Edited", "") == objective]
            if not subset:
                continue
            nonempty = sum(1 for row in subset if row.get(metric, "").strip() != "")
            metric_rates[objective] = (nonempty + 2) / (len(subset) + 4)
        nonempty_all = sum(1 for row in rows if row.get(metric, "").strip() != "")
        metric_rates["__global__"] = (nonempty_all + 2) / (len(rows) + 4)
        rates[metric] = metric_rates
    return rates


def weighted_choice(rng: random.Random, items: list[str], weights: list[float]) -> str:
    total = sum(weights)
    if total <= 0:
        return rng.choice(items)
    point = rng.uniform(0, total)
    running = 0.0
    for item, weight in zip(items, weights):
        running += weight
        if running >= point:
            return item
    return items[-1]


def make_brand_sampler(
    rng: random.Random, rows: list[dict[str, str]]
) -> tuple[list[str], list[float]]:
    count = max(3, min(len(FICTIONAL_BRANDS), len({row["Brand"] for row in rows})))
    brands = FICTIONAL_BRANDS[:count]
    source_weights = [value for _, value in Counter(row["Brand"] for row in rows).most_common()]
    while len(source_weights) < count:
        source_weights.append(max(1, source_weights[-1] // 2 if source_weights else 1))
    weights = [
        max(1.0, source_weights[index] * rng.uniform(0.72, 1.28))
        for index in range(count)
    ]
    return brands, weights


def make_creative_pool(rng: random.Random, code: str, unique_count: int) -> tuple[list[str], list[float]]:
    target = max(40, round(unique_count * rng.uniform(0.92, 1.08)))
    creatives: list[str] = []
    used: set[str] = set()
    index = 1
    while len(creatives) < target:
        fmt = rng.choice(CREATIVE_FORMATS[code])
        theme = rng.choice(CREATIVE_THEMES)
        suffix = rng.choice(["AWARENESS", "TRIAL", "REVIEW", "DROP", "EDIT", "BOOST"])
        if code == "TT":
            name = f"Post{index:02d}-{fmt}-{theme.title().replace('_', '')}{suffix.title()}"
        else:
            name = f"POST{index:02d}-{fmt}-{theme}{suffix}"
        if name not in used:
            creatives.append(name)
            used.add(name)
        index += 1
    weights = [1 / ((rank + 1) ** 0.62) for rank in range(len(creatives))]
    return creatives, weights


def int_string(value: float) -> str:
    if not math.isfinite(value):
        return "0"
    return str(max(0, int(round(value))))


def generate_rows(
    rng: random.Random,
    config: PlatformConfig,
    source_rows: list[dict[str, str]],
    date_shift_days: int,
) -> list[dict[str, str]]:
    metric_cols = [
        col
        for col in config.columns
        if col not in {"Brand", "Objective Edited", "Creative Name", "Camp Type", "Month", "Day"}
    ]
    group_stats, global_stats = build_group_stats(source_rows, metric_cols)
    ratio_stats, global_ratios = build_ratio_stats(source_rows, config, metric_cols)
    rates = nonempty_rates(source_rows, metric_cols)
    brands, brand_weights = make_brand_sampler(rng, source_rows)
    creatives, creative_weights = make_creative_pool(
        rng, config.code, len({row["Creative Name"] for row in source_rows})
    )
    generated: list[dict[str, str]] = []

    for source_row in source_rows:
        source_day = datetime.strptime(source_row["Day"], "%Y-%m-%d")
        shifted_day = source_day + timedelta(days=date_shift_days)
        objective = source_row.get("Objective Edited", "") or "REACH"
        row = {
            "Brand": weighted_choice(rng, brands, brand_weights),
            "Objective Edited": objective,
            "Creative Name": weighted_choice(rng, creatives, creative_weights),
            "Camp Type": rng.choice(config.campaign_types),
            "Month": shifted_month_label(shifted_day),
            "Day": shifted_day.strftime("%Y-%m-%d"),
        }

        spend_value = sample_metric(
            rng, config.spend_col, source_row, group_stats, global_stats
        )
        cpm = sample_ratio(rng, "__CPM__", source_row, ratio_stats, global_ratios)
        impressions_value = max(1.0, spend_value / cpm * 1000)
        row[config.spend_col] = int_string(spend_value)
        row["Impressions"] = int_string(impressions_value)

        for metric in metric_cols:
            if metric in {config.spend_col, "Impressions"}:
                continue
            if config.code == "FB" and metric not in {config.spend_col, "Impressions"}:
                rate = rates[metric].get(objective, rates[metric]["__global__"])
                if rng.random() > rate:
                    row[metric] = ""
                    continue
            metric_rate = sample_ratio(rng, metric, source_row, ratio_stats, global_ratios)
            row[metric] = int_string(impressions_value * metric_rate)

        if config.code == "TT":
            view_6s = int(row.get("View 6s") or 0)
            view_15s = int(row.get("View 15s") or 0)
            if view_15s > view_6s:
                row["View 6s"] = str(view_15s + rng.randint(0, max(1, view_15s // 3)))

        generated.append(row)

    scale_monthly_totals(rng, config, source_rows, generated, metric_cols)
    return generated


def metric_total(rows: list[dict[str, str]], metric: str) -> float:
    return sum(to_number(row.get(metric)) or 0.0 for row in rows)


def rows_by_month(rows: list[dict[str, str]]) -> dict[str, list[dict[str, str]]]:
    buckets: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in rows:
        buckets[row["Month"]].append(row)
    return buckets


def scale_monthly_totals(
    rng: random.Random,
    config: PlatformConfig,
    source_rows: list[dict[str, str]],
    generated_rows: list[dict[str, str]],
    metric_cols: list[str],
) -> None:
    source_months = rows_by_month(source_rows)
    generated_months = rows_by_month(generated_rows)
    platform_scales = {metric: rng.uniform(0.62, 1.38) for metric in metric_cols}

    # Source and shifted month labels are parallel by row order.
    month_pairs = {
        source_rows[index]["Month"]: generated_rows[index]["Month"]
        for index in range(min(len(source_rows), len(generated_rows)))
    }

    for metric in metric_cols:
        for source_month, generated_month in month_pairs.items():
            target = (
                metric_total(source_months[source_month], metric)
                * platform_scales[metric]
                * rng.uniform(0.9, 1.1)
            )
            rows = [row for row in generated_months[generated_month] if row.get(metric, "") != ""]
            current = metric_total(rows, metric)
            if not rows or current <= 0 or target <= 0:
                continue
            factor = target / current
            for row in rows:
                row[metric] = int_string((to_number(row[metric]) or 0.0) * factor)

    if config.code == "TT":
        for row in generated_rows:
            view_6s = int(row.get("View 6s") or 0)
            view_15s = int(row.get("View 15s") or 0)
            if view_15s > view_6s:
                row["View 6s"] = str(view_15s)


def clean_rows(config: PlatformConfig, rows: list[dict[str, str]]) -> list[list[str]]:
    return [[row.get(col, "") for col in config.columns] for row in rows]


def source_identity_values(rows: list[dict[str, str]]) -> set[str]:
    values: set[str] = set()
    for row in rows:
        for col in ("Brand", "Creative Name", "Camp Type"):
            value = row.get(col, "").strip()
            if value:
                values.add(value)
    return values


def validate_output(
    config: PlatformConfig,
    source_header: list[str],
    source_rows: list[dict[str, str]],
    generated_rows: list[dict[str, str]],
    clean_path: Path,
    compat_path: Path,
    date_shift_days: int,
) -> list[str]:
    errors: list[str] = []
    clean_text = clean_path.read_text(encoding="utf-8-sig")
    compat_text = compat_path.read_text(encoding="utf-8-sig")
    combined_text = clean_text + "\n" + compat_text

    if "QUERY(IMPORTRANGE" in combined_text or "docs.google.com/spreadsheets" in combined_text:
        errors.append(f"{config.code}: confidential sheet formula leaked into output")

    generated_identity_values = source_identity_values(generated_rows)
    leaked_values = source_identity_values(source_rows) & generated_identity_values
    if leaked_values:
        errors.append(
            f"{config.code}: original identity value leaked: {sorted(leaked_values)[0]!r}"
        )

    with clean_path.open("r", encoding="utf-8-sig", newline="") as handle:
        clean_reader = csv.reader(handle)
        clean_header = next(clean_reader)
        if clean_header != config.columns:
            errors.append(f"{config.code}: clean header mismatch")
        clean_count = sum(1 for _ in clean_reader)
        if abs(clean_count - len(source_rows)) > max(1, round(len(source_rows) * 0.03)):
            errors.append(f"{config.code}: clean row count drifted beyond +/-3%")

    with compat_path.open("r", encoding="utf-8-sig", newline="") as handle:
        compat_reader = csv.reader(handle)
        compat_header = next(compat_reader)
        if len(compat_header) != len(source_header):
            errors.append(f"{config.code}: compat header width mismatch")
        if any(cell.strip() for cell in compat_header[len(config.columns) :]):
            errors.append(f"{config.code}: compat extra headers should be blank")

    original_full_rows = {tuple(row.get(col, "") for col in config.columns) for row in source_rows}
    generated_full_rows = {tuple(row.get(col, "") for col in config.columns) for row in generated_rows}
    if original_full_rows & generated_full_rows:
        errors.append(f"{config.code}: exact source row appeared in synthetic output")

    for source_row, generated_row in zip(source_rows, generated_rows):
        source_day = datetime.strptime(source_row["Day"], "%Y-%m-%d")
        generated_day = datetime.strptime(generated_row["Day"], "%Y-%m-%d")
        if generated_day != source_day + timedelta(days=date_shift_days):
            errors.append(f"{config.code}: date shift mismatch")
            break
        if generated_row["Month"] != shifted_month_label(generated_day):
            errors.append(f"{config.code}: month label does not match shifted date")
            break

    metric_cols = [
        col
        for col in config.columns
        if col not in {"Brand", "Objective Edited", "Creative Name", "Camp Type", "Month", "Day"}
    ]
    for row in generated_rows:
        for metric in metric_cols:
            value = row.get(metric, "")
            if value == "":
                continue
            if to_number(value) is None or to_number(value) < 0:
                errors.append(f"{config.code}: invalid metric value in {metric}")
                return errors

    return errors


def share_by_month(rows: list[dict[str, str]], metric: str) -> dict[str, float]:
    buckets = {month: metric_total(items, metric) for month, items in rows_by_month(rows).items()}
    total = sum(buckets.values())
    if total <= 0:
        return {month: 0.0 for month in buckets}
    return {month: value / total for month, value in buckets.items()}


def print_summary(config: PlatformConfig, source_rows: list[dict[str, str]], generated_rows: list[dict[str, str]]) -> None:
    source_dates = [row["Day"] for row in source_rows]
    generated_dates = [row["Day"] for row in generated_rows]
    print(f"{config.code}: generated {len(generated_rows):,} rows")
    print(f"{config.code}: date range {min(generated_dates)} to {max(generated_dates)}")

    for metric in (config.spend_col, "Impressions", config.click_col):
        source_share = share_by_month(source_rows, metric)
        generated_share = share_by_month(generated_rows, metric)
        deltas = []
        for source_month in sorted(source_share):
            matching_months = sorted(generated_share)
            month_index = sorted(source_share).index(source_month)
            if month_index < len(matching_months):
                deltas.append(abs(source_share[source_month] - generated_share[matching_months[month_index]]))
        max_delta = max(deltas) if deltas else 0.0
        print(f"{config.code}: max monthly {metric} share delta {max_delta:.1%}")


def main() -> int:
    args = parse_args()
    rng = random.Random(args.seed)
    input_dir = Path(args.input_dir)
    output_dir = Path(args.output_dir)
    clean_dir = output_dir / "clean"
    compat_dir = output_dir / "compat"
    all_errors: list[str] = []

    for config in PLATFORMS:
        source_header, source_rows = read_source(input_dir / config.source_name, config.columns)
        generated_rows = generate_rows(rng, config, source_rows, args.date_shift_days)

        clean_path = clean_dir / config.clean_name
        compat_path = compat_dir / config.compat_name
        clean_data = clean_rows(config, generated_rows)
        extra_width = max(0, len(source_header) - len(config.columns))
        compat_header = config.columns + [""] * extra_width
        compat_data = [row + [""] * extra_width for row in clean_data]

        write_csv(clean_path, config.columns, clean_data)
        write_csv(compat_path, compat_header, compat_data)

        print_summary(config, source_rows, generated_rows)
        all_errors.extend(
            validate_output(
                config,
                source_header,
                source_rows,
                generated_rows,
                clean_path,
                compat_path,
                args.date_shift_days,
            )
        )

    if all_errors:
        print("Validation failed:")
        for error in all_errors:
            print(f"- {error}")
        return 1

    print("Validation passed: outputs are sanitized and dashboard-shaped.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
