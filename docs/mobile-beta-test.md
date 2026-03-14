 # Mobile Beta Testing — PWA Install Guide

**App:** SME POS — Filipino Store Manager
**Purpose:** Offline-first Point-of-Sale and inventory manager for Filipino sari-sari stores

---

## Android (Recommended)

### Install via Chrome

1. Open **Chrome** on your Android phone
2. Navigate to the app URL (provided by the team)
3. Wait for the page to fully load (takes ~3 seconds on first load)
4. Tap the **three-dot menu (⋮)** in the top-right corner
5. Tap **"Add to Home screen"** or **"Install app"**
6. Confirm the install prompt — tap **"Add"** or **"Install"**
7. The **SME POS** icon will appear on your home screen
8. Tap the icon to launch — it opens full-screen with no browser chrome

### Troubleshooting (Android)

- **"Add to Home screen" not appearing?** Make sure you're using Chrome, not Samsung Browser or Firefox
- **App not loading?** Check your internet connection — first load requires network; after that, it works offline
- **Old version showing?** Pull down to refresh inside the app, or clear Chrome cache for the site

---

## iOS (iPhone / iPad)

### Install via Safari

> **Must use Safari** — Chrome and other browsers on iOS cannot install PWAs

1. Open **Safari** on your iPhone or iPad
2. Navigate to the app URL (provided by the team)
3. Wait for the page to fully load
4. Tap the **Share button** (box with arrow pointing up) at the bottom of the screen
5. Scroll down in the share sheet and tap **"Add to Home Screen"**
6. Edit the name if desired (default: "SME POS"), then tap **"Add"** in the top-right
7. The app icon appears on your home screen
8. Launch it from there — it opens in standalone mode (no Safari toolbar)

### Troubleshooting (iOS)

- **Share button missing?** Scroll down — on newer iOS the toolbar is at the bottom
- **"Add to Home Screen" not in the list?** Scroll down further in the share sheet; it may be below other options
- **App shows Safari bar instead of full-screen?** You may have opened it from a link instead of the home screen icon. Always launch from the icon you added
- **iOS 16.4 or earlier?** PWA support is limited. Upgrade to iOS 16.4+ for best experience

---

## First-Time Setup (Both Platforms)

After installing, complete these steps to verify the app is working correctly:

1. **Open the app** from the home screen icon
2. **Dashboard loads** — you should see the dark-theme dashboard with empty charts (no data yet)
3. **Add a test product**: go to Inventory → tap "+" → add a sample product (e.g., "Royal Tru-Orange", ₱15, qty 24)
4. **Record a test sale**: go to Sales → tap the product → tap "Checkout" → confirm the sale
5. **Log a test expense**: go to Expenses → tap "+" → log a small expense (e.g., "Plastic bags", ₱20)
6. **Check the Report**: go to Report → verify today's sales and expenses appear
7. **Test offline**: turn on Airplane mode → navigate around the app → confirm everything still works
8. **Turn Airplane mode off** and confirm the app resumes normally

---

## What Works Offline

- Viewing all products, sales history, expenses, reports
- Recording new sales
- Adding and adjusting inventory
- Logging expenses

## What Requires Internet

- First install / initial page load
- Product sync to Supabase (if configured)
- PWA update delivery (new versions)

---

## Reporting Issues

If you encounter a bug or unexpected behavior:

1. Note what you were doing when the issue occurred
2. Note your device model and OS version (Settings → About Phone)
3. Take a screenshot if possible
4. Report to the team with: **device**, **OS version**, **steps to reproduce**, **screenshot**

---

## Known Limitations (Beta)

- Sales and expenses are **device-local only** — data does not sync between devices
- Only **product catalog** syncs to the cloud (requires Supabase credentials)
- **No multi-user support** — each device maintains its own database
- Void/reversal operations adjust reports but keep records for audit trail

---

*Last updated: March 2026*
