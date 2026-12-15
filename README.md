# Ukraine Conflict & Strike Analysis Dashboard

A zero-backend, static interactive dashboard derived from `Copy of Ukraine Acled Data.xlsx`, built for immediate deployment on **GitHub Pages** via **GitHub Actions** (or Netlify, Vercel, or Cloudflare Pages).

## Typography & Stylesheet (`css/styles.css`)
Implements the seven required typography classes:
- `.heading-1` (`28px`, bold)
- `.heading-2` (`20px`, bold)
- `.heading-3` (`16px`, semibold)
- `.body-text-1` (`15px`, regular)
- `.body-text-2` (`14px`, regular)
- `.body-sub-text-1` (`13px`, medium)
- `.body-sub-text-2` (`12px`, regular)

## Structure
- **Tab One — National Analysis**
  1. **Civilian Fatalities and Injuries throughout Ukraine** (`UN Casualty Data` tab; source: `https://ukraine.ohchr.org/en/reports`)
  2. **Chart of ACLED Strikes and Fatalities this year - by four week period** (12 four-week buckets across 48 full weeks of 2026 ACLED data)
  3. **Chart of ACLED Strikes and Fatalities this year - by day** (2026 daily Aeris strike telemetry by weapon class paired with ACLED daily fatality rates)
- **Tab Two — Oblast Analysis**
  - Interactive regional intensity grid across all 27 Ukrainian administrative units, 4-week regional trajectory chart, Top 15 Oblast comparison chart, and sortable breakdown table combining ACLED events/fatalities with Aeris Oblast Air-Alert telemetry.

## Hosting via GitHub Actions
1. Push the contents of `dashboard_site/` to the root of a GitHub repository (`main` branch).
2. In your repository settings, go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` workflow will automatically publish the site on every push to `main`.
