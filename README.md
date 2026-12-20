# Anti Advertisement

افزونهٔ Manifest V3 کروم برای مسدود کردن درخواست‌های تبلیغاتی رایج و جلوگیری از باز شدن سایت‌های دیگر در اثر کلیک.

## نصب در کروم

1. این مخزن را دانلود یا کلون کنید.
2. در کروم وارد `chrome://extensions` شوید و **Developer mode** را روشن کنید.
3. روی **Load unpacked** بزنید و پوشهٔ `extension` را انتخاب کنید.
4. تب‌هایی را که از قبل باز بوده‌اند یک بار بازخوانی کنید تا محافظ کلیک روی آن‌ها فعال شود.
5. از منوی افزونه‌ها، **Anti Advertisement** را باز کنید. دکمهٔ **Protection** هر دو قابلیت را روشن یا خاموش می‌کند. کروم این انتخاب را برای اجرای بعدی ذخیره می‌کند.

## رفتار افزونه

- کلیک روی لینک خارجی و هدایت اسکریپتی پس از کلیک را در تب فعلی تشخیص می‌دهد. لینک‌هایی که تب تازه باز می‌کنند و فراخوانی‌های رایج `window.open()` هم پوشش داده می‌شوند.
- اگر سایت با یک کلیک بخواهد همان صفحه را در تب تازه باز کند و آدرس تب اصلی را عوض کند، محافظ تلاش می‌کند صفحه را در همان تب اصلی نگه دارد. این شامل باز کردن نسخهٔ تکراری با اسکریپت و لینک‌هایی می‌شود که هم‌زمان تب تازه باز می‌کنند و تب اصلی را تغییر می‌دهند.
- دامنهٔ پایه با Public Suffix List تشخیص داده می‌شود. `www.example.com` و `blog.example.com` یک سایت محسوب می‌شوند و `alice.github.io` و `bob.github.io` دو سایت جدا هستند.
- یک قانون شبکه، هدایت‌های HTTP به بیرون از سایت را هم برای درخواست‌هایی که کروم به یک دامنهٔ مبدأ نسبت می‌دهد مسدود می‌کند. این قانون می‌تواند هدایت خودکار صفحه را هم متوقف کند. برای هدایت سمت سرور ممکن است کروم صفحهٔ «درخواست مسدود شد» را نشان دهد.
- لینک‌های خارجی عادی و ورود یا پرداخت در سایت‌های دیگر هم ممکن است مسدود شوند. برای باز کردن چنین لینکی، موقتاً **Protection** را خاموش کنید.
- فهرست تبلیغات روی تعدادی از سرویس‌های رایج تمرکز دارد. تبلیغات هم‌دامنه یا تبلیغاتی که مستقیماً در محتوای صفحه جاسازی شده‌اند ممکن است دیده شوند. در روش‌هایی مثل باز کردن پنجرهٔ خالی و پر کردن آن بعداً، ممکن است پنجرهٔ خالی باز بماند.

## Development

Load `extension/` as an unpacked Chrome extension. No build is required to load the checked-in files.

Use Node.js 22+ and a recent Google Chrome to run the local browser tests.

```sh
node tests/chrome.mjs
```

Set `CHROME_PATH` if Chrome is installed outside its default location. The test starts its own temporary Chrome profile and uses a local HTTP server.

To update the filter list or public suffix data, update `third_party/public-suffix-list.dat` from the [official Public Suffix List](https://publicsuffix.org/list/) and/or edit the ad domains in `scripts/generate-rules.mjs`, then regenerate the checked-in rules.

```sh
node scripts/generate-rules.mjs
```

## Chrome Web Store packaging

On Windows, run the following from the repository root.

```powershell
New-Item -ItemType Directory -Force dist | Out-Null
$files = Get-ChildItem extension -Exclude _metadata
Compress-Archive -Path $files.FullName -DestinationPath dist/anti-advertisement-0.1.1.zip -Force
```

On macOS or Linux, run `mkdir -p dist`, then `(cd extension && zip -r ../dist/anti-advertisement-0.1.1.zip . -x '_metadata/*')`. The ZIP must have `manifest.json` at its root.

The extension needs the declarative network request permission to block ad requests and cross-site navigation, storage to persist the switch, and HTTP/HTTPS content scripts to handle click-driven navigation before the browser opens it. Use [the privacy policy](PRIVACY.md) for the store listing and see the [Chrome Web Store submission guide](https://developer.chrome.com/docs/webstore/publish/) for listing assets and review.
