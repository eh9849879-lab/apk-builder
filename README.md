# APK Builder

Convert HTML/web projects to Android APK/AAB.

## Backend API
Base: `https://your-project.vercel.app`

| Method | Endpoint | Body |
|---|---|---|
| POST | `/api/upload` | `{ files: [{path, content, encoding?}] }` |
| POST | `/api/config` | `{ appName, packageName, versionCode, versionName, permissions[], icon? }` |
| POST | `/api/build` | `{ buildType: "apk" \| "aab" }` |
| GET | `/api/status/:runId` | — |
| GET | `/api/download/:runId?type=apk` | — |
| POST | `/api/keys` | `{ alias?, password, commonName? }` |

## Deploy
1. GitHub pe repo banao, yeh saara code push karo
2. Vercel → Import Git Repository → repo select
3. Settings → Environment Variables mein 4 vars daalo:
   - `GITHUB_TOKEN` (PAT, scopes: `repo` + `workflow`)
   - `GITHUB_OWNER`
   - `GITHUB_REPO`
   - `GITHUB_BRANCH` = `main`
4. Deploy → URL copy karo
5. Repo → Settings → Actions → General → Workflow permissions → **"Read and write"** enable
6. Repo → Settings → Secrets → Actions:
   - Keystore generate karke `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` add karo (optional — sirf signed release ke liye)

## Flow
1. POST /api/upload → files commit
2. POST /api/config → config.json commit
3. POST /api/build → workflow trigger → `{ runId }`
4. GET /api/status/{runId} poll (3s) → success/fail
5. GET /api/download/{runId} → redirect to APK
