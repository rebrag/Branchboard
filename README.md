# Branch Desk

**Branch Desk** is an internal tool for branch staff at the fictional **Harborline Bank**: a small CRM
for personal bankers plus an in-branch account-opening wizard. A banker starts the day on a dashboard
of follow-ups, finds a customer, reviews their accounts and history, logs interactions, and opens a new
Checking, Savings or CD account in a guided six-step flow with validation on both the client and the
server. It is a portfolio project built on the stack used by many retail-banking engineering teams:
a **Vue 3** single-page app talking to a **.NET 10** Web API, hosted on Vercel and **Azure App Service**.

> **Everything here is fake.** Harborline Bank does not exist. Every customer, address, phone number,
> account and balance is invented demo data, no full SSN is ever generated or stored (only masked
> values such as `***-**-1234`), and there is no real authentication, identity verification or OFAC
> screening.

**Live demo:** <https://branchdesk.vercel.app> · **API docs (Swagger):** <https://branch-desk-api-jg-hghdapgmerc3ckd2.westus3-01.azurewebsites.net/swagger>

_The API runs on Azure's free tier and sleeps when idle, so the first load can take 10 to 30 seconds._

![Branch Desk Today dashboard: tasks due today, overdue tasks and recently opened accounts](docs/screenshots/today.png)

---

## Architecture

```mermaid
flowchart LR
    banker(["Banker's browser"])

    subgraph vercel["Vercel"]
        spa["Vue 3 SPA<br/>Vite · Pinia · PrimeVue"]
        msw["MSW mock layer<br/>(optional, in-browser)"]
    end

    subgraph azure["Azure App Service (Linux)"]
        api[".NET 10 minimal API<br/>validation · OpenAPI · CORS"]
        db[("SQLite file<br/>/home/data/branchdesk.db")]
    end

    seed[["seed.json<br/>25 fictional customers"]]
    actions["GitHub Actions"]

    banker -->|HTTPS| spa
    spa -->|"JSON over HTTPS"| api
    spa -.->|"VITE_USE_MOCKS=true"| msw
    api -->|"EF Core"| db
    seed -.->|"embedded resource"| api
    seed -.->|"imported"| msw
    actions -->|"build · test · deploy"| azure
```

- **One seed file, two consumers.** `web/src/mocks/seed.json` is embedded into the API assembly and
  imported by the browser mock layer, so the demo looks the same with or without the backend.
- **The server is the authority.** The wizard validates each step with Zod for a responsive experience;
  the API re-validates the whole submission and is what actually protects the data.
- **The frontend never calls `fetch` directly.** Components and stores go through the typed client in
  `web/src/api`, and an ESLint rule enforces it.

## Features

**Today (dashboard)**

- Greeting for the signed-in banker (hardcoded: _Jordan Lee, Personal Banker, Downtown Branch_)
- Stat cards, tasks due today, overdue tasks (highlighted), accounts opened in the last 7 days
- Mark follow-ups done inline

**Customers**

- Debounced search by name, email or phone (`5550142` finds `(207) 555-0142`), with stale requests
  cancelled
- Server-side pagination, click through to the profile

**Customer profile (CRM)**

- Header with key details, segment tag and masked SSN
- Accounts with `Intl`-formatted balances, an interaction timeline, follow-up tasks
- "Log interaction" and "Add follow-up" dialogs with validation

**Open account wizard (in-branch account opening)**

1. **Product**: Checking, Savings or CD (CD adds a 6, 12 or 24 month term)
2. **Identity check**: ID type, last 4 of the ID number, and a checklist (government ID, address, OFAC,
   all simulated)
3. **Ownership**: Individual or Joint (joint requires the second owner's name and relationship)
4. **Disclosures**: scrollable sample text and required acknowledgments
5. **Funding**: opening deposit with per-product minimums (Checking $25, Savings $50, CD $500), funded
   by cash or a transfer from one of the customer's accounts
6. **Review & submit**: summary with Edit links that return straight to the review

Back and Next never lose data (state lives in a Pinia store), a progress indicator shows completed
steps and steps needing attention, and after submit the confirmation screen and the customer's profile
show the new account and timeline entry without a page reload.

**Quality**

- Loading, empty and error states on every data view
- Responsive down to tablet width; keyboard accessible; labelled fields with `aria-describedby` errors;
  focus moves to the step heading or the first invalid field
- `ProblemDetails` (RFC 9457) for every API error, with field-level messages on 400s
- 80 xUnit tests and 117 Vitest tests
- "Demo data — reset" in the footer restores the seed data

## Tech stack

| Layer    | Technology                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------- |
| Frontend | Vue 3 (`<script setup>`, strict TypeScript), Vite, Vue Router, Pinia, PrimeVue (Aura, one theme) |
| Forms    | VeeValidate + Zod                                                                               |
| Mocking  | MSW (in-browser), sharing the API's seed data                                                   |
| Testing  | Vitest + Vue Test Utils; xUnit + `WebApplicationFactory`                                        |
| Quality  | ESLint, Prettier, `vue-tsc`, warnings-as-errors on the API                                      |
| Backend  | .NET 10 minimal API, EF Core, SQLite                                                            |
| API docs | Built-in OpenAPI document + Swagger UI                                                          |
| Hosting  | Vercel (frontend), Azure App Service on Linux (API), GitHub Actions (CI/CD)                     |

## Project structure

```text
.
├── .github/workflows/
│   ├── api.yml                  # build, test, deploy the API to Azure App Service
│   └── web.yml                  # lint, type-check, test, build the frontend
├── api/
│   ├── BranchDesk.slnx
│   ├── BranchDesk.Api/
│   │   ├── Program.cs           # composition root and HTTP pipeline
│   │   ├── Domain/              # entities, enums, product rules
│   │   ├── Data/                # DbContext, seeding, SQLite location
│   │   ├── Contracts/           # request/response DTOs and mapping
│   │   ├── Validation/          # server-side validators
│   │   ├── Services/            # account-opening transaction
│   │   ├── Endpoints/           # minimal API route groups
│   │   └── Infrastructure/      # CORS, error handling, branch clock
│   └── BranchDesk.Api.Tests/    # xUnit: endpoint + validator tests
└── web/
    ├── vercel.json
    └── src/
        ├── api/                 # typed API client (the only place fetch is used)
        ├── stores/              # Pinia: dashboard, customers, profile, account wizard
        ├── validation/          # Zod schemas and step-validation logic
        ├── domain/              # product rules, labels, sort orders
        ├── components/          # layout, common, customers, tasks, wizard
        ├── views/               # Today, Customers, Customer profile, Open account
        └── mocks/               # MSW handlers, mock database, seed.json
```

## Run it locally

**Prerequisites:** [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) and Node.js 22.12
or newer (24 recommended).

### 1. API

```powershell
cd api
dotnet run --project BranchDesk.Api
```

The API listens on <http://localhost:5080>. Swagger UI is at <http://localhost:5080/swagger>. On first
start it creates `api/BranchDesk.Api/App_Data/branchdesk.db` and seeds it. In Development,
`http://localhost:5173` is already an allowed CORS origin.

### 2. Frontend

In a second terminal:

```powershell
cd web
npm install
npm run dev
```

Open <http://localhost:5173>. `web/.env.development` points the app at `http://localhost:5080`.

### Frontend only (no API)

```powershell
cd web
npm run dev:mock
```

This sets `VITE_USE_MOCKS=true`: every API call is answered in the browser by MSW from the same seed
data. A "Mock data" tag appears in the header, and changes last until the page is reloaded.

### Tests and checks

```powershell
# API: 80 tests (account-opening endpoint, validators, search, dashboard, reset, CORS)
cd api
dotnet test

# Frontend: 117 tests (wizard step validation, wizard store, formatting, TaskList, mock API)
cd web
npm test
npm run lint
npm run type-check
npm run build
```

## Configuration

### API (environment variables / app settings)

| Setting                      | Default                                                             | Purpose                                                                                           |
| ---------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `ALLOWED_ORIGINS`            | none (`http://localhost:5173` in Development)                       | Comma-separated CORS origins. Wildcard subdomains such as `https://*.vercel.app` are supported.   |
| `DATABASE_PATH`              | `/home/data/branchdesk.db` on App Service, `App_Data/` locally      | Where the SQLite file lives. Falls back to the temp directory if the path is not writable.        |
| `Demo__ReseedDailyOnStartup` | `true`                                                              | On startup, replace demo data that was seeded on an earlier business day.                         |
| `Branch__TimeZone`           | `America/New_York`                                                  | The branch's time zone. "Due today" and "overdue" follow the branch's business date, not UTC.     |

### Frontend (build-time, set in Vercel)

| Variable            | Example                                    | Purpose                                                              |
| ------------------- | ------------------------------------------ | -------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | `https://branch-desk-api.azurewebsites.net` | Origin of the API. No trailing slash, no `/api` suffix.              |
| `VITE_USE_MOCKS`    | `false`                                    | `true` serves all data from the in-browser mock layer instead.       |

Vite inlines these at build time, so changing one in Vercel requires a redeploy.

## API

| Method  | Route                               | Description                                                             |
| ------- | ----------------------------------- | ----------------------------------------------------------------------- |
| `GET`   | `/api/customers?search=&page=&pageSize=` | Search by name, email or phone (paginated)                         |
| `GET`   | `/api/customers/{id}`               | Profile with accounts, interactions (newest first) and tasks            |
| `POST`  | `/api/customers/{id}/interactions`  | Log an interaction                                                      |
| `POST`  | `/api/customers/{id}/tasks`         | Add a follow-up task                                                    |
| `PATCH` | `/api/tasks/{id}`                   | Mark a task `Done` (or reopen it)                                       |
| `POST`  | `/api/customers/{id}/accounts`      | Open an account: creates the account **and** a timeline interaction     |
| `GET`   | `/api/dashboard`                    | Tasks due today, overdue tasks, accounts opened in 7 days, counts       |
| `POST`  | `/api/demo/reset`                   | Wipe and reseed the database (rate limited to 5 per minute)             |
| `GET`   | `/health`                           | Liveness check                                                          |

Validation failures return `400` with `application/problem+json`:

```json
{
  "title": "One or more validation errors occurred.",
  "status": 400,
  "detail": "The account could not be opened. Correct the highlighted fields and submit again.",
  "errors": {
    "openingDeposit": ["Minimum opening deposit for CD is $500.00."],
    "identity.idLast4": ["Enter the last 4 characters of the ID number (letters and digits only)."]
  }
}
```

## Deployment

The order matters a little: create the App Service first (you need its URL for Vercel), deploy the
frontend second (you need its URL for CORS), then connect the two.

### 0. Push the code to GitHub

```powershell
git init -b main
git add .
git commit -m "Branch Desk: Vue 3 + .NET 10 portfolio project"
git remote add origin https://github.com/rebrag/Branchboard.git
git push -u origin main
```

Until the repository variable in step 2 exists, the workflow's deploy job is skipped, so this first
push only builds and tests.

### 1. Create the App Service (Azure Portal)

1. Sign in to the [Azure Portal](https://portal.azure.com) and choose **Create a resource → Web App**.
2. **Basics** tab:
   - **Resource group:** create new, e.g. `rg-branch-desk`
   - **Name:** something globally unique, e.g. `branch-desk-api-<yourinitials>`. Your API URL will be
     `https://<name>.azurewebsites.net` (the portal shows the exact default domain after creation;
     newer apps may get a region-specific hostname, in which case use that one everywhere below).
   - **Publish:** `Code`
   - **Runtime stack:** `.NET 10 (LTS)`
   - **Operating System:** `Linux`
   - **Region:** one near you
   - **Pricing plan:** create a new Linux plan and choose **Free F1** (if F1 is unavailable in the
     region, pick another region or the cheapest Basic **B1**)
3. Leave the other tabs at their defaults and select **Review + create → Create**.
4. Open the new Web App, then go to **Settings → Environment variables → App settings** and add:

   | Name              | Value                                                            |
   | ----------------- | ---------------------------------------------------------------- |
   | `ALLOWED_ORIGINS` | `https://placeholder.vercel.app` for now; you fix this in step 4 |

   Select **Apply**. Nothing else is required: the app writes its SQLite file to
   `/home/data/branchdesk.db`, which is App Service's persistent, writable storage, and creates and
   seeds the database on startup if it is missing.

5. Go to **Settings → Configuration → General settings**:
   - Turn **SCM Basic Auth Publishing Credentials** to **On** (required to download a publish profile)
   - Turn **HTTPS Only** to **On**
   - Select **Save**
6. Back on **Overview**, select **Download publish profile** and keep the file handy. Treat it like a
   password.

<details>
<summary>Prefer the Azure CLI?</summary>

```powershell
az group create --name rg-branch-desk --location eastus
az appservice plan create --resource-group rg-branch-desk --name plan-branch-desk --is-linux --sku F1
az webapp list-runtimes --os linux   # confirm the exact .NET 10 runtime string
az webapp create --resource-group rg-branch-desk --plan plan-branch-desk --name <app-name> --runtime "DOTNETCORE:10.0"
az webapp config appsettings set --resource-group rg-branch-desk --name <app-name> --settings ALLOWED_ORIGINS=https://placeholder.vercel.app
az webapp deployment list-publishing-profiles --resource-group rg-branch-desk --name <app-name> --xml
```

</details>

### 2. Deploy the API with GitHub Actions

In the GitHub repository, open **Settings → Secrets and variables → Actions**:

1. **Secrets** tab → **New repository secret**
   - Name: `AZURE_WEBAPP_PUBLISH_PROFILE`
   - Value: paste the entire contents of the publish profile file
2. **Variables** tab → **New repository variable**
   - Name: `AZURE_WEBAPP_NAME`
   - Value: your App Service name (for example `branch-desk-api-jg`)

Then open **Actions → API → Run workflow** (or push any change under `/api`).
[`.github/workflows/api.yml`](.github/workflows/api.yml) restores, builds, runs the xUnit tests,
publishes, deploys, and finishes by calling `/health`.

Check it: open `https://<your-app>.azurewebsites.net/swagger`, then try `GET /api/dashboard`.

### 3. Deploy the frontend to Vercel

1. In [Vercel](https://vercel.com/new), **Add New → Project** and import the GitHub repository.
2. Set **Root Directory** to `web`. The framework preset is detected as **Vite**;
   [`web/vercel.json`](web/vercel.json) supplies the build settings and the SPA rewrite to
   `index.html` (so deep links like `/customers/3` work on refresh).
3. Under **Environment Variables**, add (for Production and Preview):

   | Name                | Value                                  |
   | ------------------- | -------------------------------------- |
   | `VITE_API_BASE_URL` | `https://<your-app>.azurewebsites.net` |
   | `VITE_USE_MOCKS`    | `false`                                |

4. Select **Deploy** and note the production URL, e.g. `https://branchboard.vercel.app`.

### 4. Connect the two (CORS)

1. In the Azure Portal, open the Web App → **Settings → Environment variables** and set
   `ALLOWED_ORIGINS` to your Vercel production URL, exactly as the browser shows it and with no
   trailing slash:

   ```text
   https://branchboard.vercel.app
   ```

   To also allow Vercel preview deployments, add a wildcard:
   `https://branchboard.vercel.app,https://*.vercel.app`. Note that the wildcard lets _any_ site on
   `vercel.app` call the API, which is fine for a fake-data demo and not something to copy into a
   real system.

2. Select **Apply**. The app restarts with the new setting.
3. Open the Vercel URL. The Today screen should load real data from Azure.

### Good to know

- **Cold starts.** On the Free tier the app unloads after about 20 minutes idle, and the next request
  can take 10 to 30 seconds. The frontend shows a "may be waking up" message with a retry button.
- **If the API is down or out of free CPU minutes,** set `VITE_USE_MOCKS=true` in Vercel and redeploy:
  the demo keeps working entirely in the browser.
- **Demo freshness.** Seed dates are relative to "today". When the app starts on a new business day it
  reseeds, so there is always work due today. Set `Demo__ReseedDailyOnStartup=false` to turn that off.
- **SQLite on App Service.** `/home` is a network share, so the database runs in rollback-journal mode
  (not WAL) and the app probes the location with a real write at startup. If that ever fails it logs
  a warning and falls back to local temp storage; you can also set `DATABASE_PATH=/tmp/branchdesk.db`
  explicitly. Check **Log stream** in the portal to see which path is in use.

## Screenshots

Captured from the live demo. The Today dashboard is shown at the top of this page.

### Customer search

Debounced search by name, email or phone, with server-side pagination.

![Customer search results for "ha"](docs/screenshots/customers.png)

### Customer profile

Key details, accounts with formatted balances, follow-up tasks and the interaction timeline.

![Customer profile for a fictional customer](docs/screenshots/customer-profile.png)

### Open account wizard

Step 1 of 6, with the progress indicator and inline validation after trying to continue without a CD term.

![Open account wizard showing a validation message on the Product step](docs/screenshots/open-account-wizard.png)

### Review & submit

Everything entered across the five steps, each with an Edit link back to its step.

![Review and submit step of the open account wizard](docs/screenshots/open-account-review.png)

### Account opened

The confirmation screen: the new account, the debited funding account and the timeline entry that was recorded.

![Confirmation screen after an account is opened](docs/screenshots/open-account-success.png)

## Next steps

What I would build next to take this from demo to production:

- **Entra ID SSO for bankers.** Replace the hardcoded banker with Microsoft Entra ID sign-in (MSAL in
  the SPA, JWT bearer validation in the API), so `createdBy` comes from token claims.
- **Azure SQL instead of SQLite.** Move to Azure SQL with EF Core migrations, managed identity for the
  connection, and real concurrency control on balances.
- **Application Insights.** Request, dependency and exception telemetry via OpenTelemetry, with alerts
  on failed account openings and slow searches.
- **Role-based permissions.** Roles such as teller, personal banker and branch manager, enforced by API
  authorization policies and reflected in the UI (for example, who may open accounts or see balances).
- **Audit logging.** An append-only record of who viewed or changed what and when, covering customer
  profile views, identity-check attestations and account openings.
