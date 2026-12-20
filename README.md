# Anti Advertisement

[فارسی](#فارسی) · [English](#english)

## فارسی

<div dir="rtl">

افزونه‌ای برای کروم بر پایهٔ Manifest V3 که درخواست‌های تبلیغاتی رایج و هدایت ناخواسته به سایت‌های دیگر پس از کلیک را مسدود می‌کند.

### نصب و استفاده

1. مخزن را دانلود یا کلون کنید.
2. در کروم به `chrome://extensions` بروید و **Developer mode** را روشن کنید.
3. روی **Load unpacked** بزنید و پوشهٔ `extension` را انتخاب کنید.
4. تب‌هایی را که از قبل باز بوده‌اند، یک بار بازخوانی کنید.
5. **Anti Advertisement** را از نوار ابزار یا منوی افزونه‌ها باز کنید. دکمهٔ **Protection** مسدودسازی تبلیغات و هدایت‌ها را با هم روشن یا خاموش می‌کند. کروم این انتخاب را برای اجرای بعدی ذخیره می‌کند.

گزینهٔ **GitHub profile** در همان پنجره، پروفایل سازنده را در یک تب جدید باز می‌کند.

گزینهٔ **Donate** برای حمایت داوطلبانه از توسعهٔ افزونه است. [حمایت در دونوفا](https://donofa.ir/asgharhosseiniv)

- **Pause for 15 minutes** محافظت را فقط برای دامنهٔ پایهٔ سایت فعلی، در همهٔ تب‌های همان سایت، متوقف می‌کند. با **Resume on this site** می‌توانید زودتر آن را فعال کنید.
- بخش **Recent block** دلیل مسدودسازی اخیر در تب فعلی را نشان می‌دهد، مانند درخواست تبلیغاتی، ریدایرکت خارجی یا باز شدن تب تکراری.

نسخه‌های آمادهٔ دانلود و گزارش تغییرات در بخش انتشارهای GitHub قرار دارند. برای گزارش مشکل، آدرس سایت، مراحل تکرار و نسخهٔ کروم را اضافه کنید. [دانلود نسخه‌ها](https://github.com/asgharhosseini/Anti-advertisement/releases) · [گزارش مشکل](https://github.com/asgharhosseini/Anti-advertisement/issues)

### رفتار و محدودیت‌ها

- افزونه درخواست‌های شبکه به سرویس‌های تبلیغاتی موجود در فهرستش را مسدود می‌کند. تبلیغات هم‌دامنه یا تبلیغاتی که مستقیماً در محتوای صفحه جاسازی شده‌اند ممکن است همچنان نمایش داده شوند.
- محافظ کلیک، لینک‌ها و هدایت‌های اسکریپتی به دامنهٔ پایهٔ دیگر را در تب فعلی و در تب‌ها یا پنجره‌های تازه تشخیص می‌دهد. همچنین الگوهایی را تشخیص می‌دهد که با یک کلیک، نسخه‌ای از صفحهٔ فعلی در تب تازه باز می‌کنند و آدرس تب اصلی را عوض می‌کنند.
- دامنهٔ پایه با فهرست Public Suffix List تشخیص داده می‌شود. `www.example.com` و `blog.example.com` بخشی از یک سایت محسوب می‌شوند و `alice.github.io` و `bob.github.io` دو سایت جدا هستند.
- قانون شبکه می‌تواند هدایت‌های سمت سرور و هدایت‌های خودکار را هم مسدود کند. برای برخی هدایت‌های سمت سرور، ممکن است کروم صفحهٔ «درخواست مسدود شد» را نشان دهد. در بعضی روش‌هایی که ابتدا یک پنجرهٔ خالی باز می‌شود، پنجرهٔ خالی ممکن است باز بماند.
- لینک‌های خارجی عادی و ورود یا پرداخت در سایت‌های دیگر هم ممکن است مسدود شوند. برای ادامهٔ چنین کاری می‌توانید موقتاً **Protection** را خاموش کنید.

### توسعه و آزمون

فایل‌های موجود در مخزن را می‌توانید مستقیماً با **Load unpacked** بارگذاری کنید. برای اجرای آزمون‌ها از Node.js 22 یا بالاتر و نسخهٔ به‌روز گوگل کروم استفاده کنید.

```sh
node tests/chrome.mjs
```

آزمون‌ها از یک پروفایل موقت کروم و یک سرور HTTP محلی استفاده می‌کنند. اگر کروم در مسیر پیش‌فرض نصب نشده است، متغیر محیطی `CHROME_PATH` را روی مسیر فایل اجرایی آن تنظیم کنید.

برای به‌روزرسانی داده‌های دامنه، فایل `third_party/public-suffix-list.dat` را از منبع رسمی به‌روز کنید. برای تغییر فهرست تبلیغات، دامنه‌ها را در `scripts/generate-rules.mjs` ویرایش کنید. پس از هر تغییر، قانون‌ها را دوباره تولید کنید. [منبع رسمی Public Suffix List](https://publicsuffix.org/list/)

```sh
node scripts/generate-rules.mjs
```

### آماده‌سازی برای Chrome Web Store

در ویندوز، دستورهای زیر را از ریشهٔ مخزن اجرا کنید.

```powershell
New-Item -ItemType Directory -Force dist | Out-Null
$files = Get-ChildItem extension -Exclude _metadata
Compress-Archive -Path $files.FullName -DestinationPath dist/anti-advertisement-0.2.0.zip -Force
```

در macOS یا Linux، دستورهای زیر را از ریشهٔ مخزن اجرا کنید. فایل `manifest.json` باید در ریشهٔ ZIP باشد.

```sh
mkdir -p dist
(cd extension && zip -r ../dist/anti-advertisement-0.2.0.zip . -x '_metadata/*')
```

افزونه از `declarativeNetRequest` برای مسدود کردن درخواست‌ها، از `storage` برای نگه‌داشتن تنظیمات، از `activeTab` برای شناسایی سایت و نمایش دلیل مسدودسازی در تب فعال هنگام باز کردن پنجرهٔ افزونه، و از `alarms` برای پایان توقف موقت استفاده می‌کند. اسکریپت‌های محتوایی روی صفحات HTTP و HTTPS هدایت‌های ناشی از کلیک را تشخیص می‌دهند. [سیاست حریم خصوصی](PRIVACY.md) · [راهنمای ارسال به Chrome Web Store](https://developer.chrome.com/docs/webstore/publish/)

</div>

## English

A Manifest V3 Chrome extension that blocks common ad requests and unwanted cross-site navigation after a click.

### Installation and use

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode**.
3. Click **Load unpacked** and select the `extension` directory.
4. Reload any tabs that were already open.
5. Open **Anti Advertisement** from the toolbar or the Extensions menu. The **Protection** switch turns ad blocking and navigation protection on or off together. Chrome remembers your choice after a restart.

The **GitHub profile** link in the popup opens the developer's profile in a new tab.

The **Donate** link lets you support ongoing development. [Donate through Donofa](https://donofa.ir/asgharhosseiniv)

- **Pause for 15 minutes** pauses protection for the current site's registrable domain across its tabs. Use **Resume on this site** to turn protection back on sooner.
- **Recent block** reports a recent reason in the active tab, such as a blocked ad request, cross-site redirect, or duplicate tab.

Download packaged versions and read the change notes on GitHub. When reporting an issue, include the site URL, steps to reproduce it, and your Chrome version. [GitHub releases](https://github.com/asgharhosseini/Anti-advertisement/releases) · [Report an issue](https://github.com/asgharhosseini/Anti-advertisement/issues)

### Behavior and limitations

- The extension blocks network requests to ad services on its filter list. Same-site ads and ads embedded directly in page content may still appear.
- Click protection detects links and scripted redirects to a different registrable domain in the current tab and in new tabs or windows. It also detects patterns where a single click opens a copy of the current page in a new tab and changes the address of the original tab.
- The extension uses the Public Suffix List to identify registrable domains. It treats `www.example.com` and `blog.example.com` as part of the same site, and `alice.github.io` and `bob.github.io` as separate sites.
- The network rule can also block server-side redirects and automatic navigation. Chrome may show a blocked-request page for some server-side redirects. A blank window may remain open when a site uses certain techniques that open an empty window first.
- Ordinary external links and cross-site sign-in or checkout flows may also be blocked. You can temporarily switch off **Protection** to continue.

### Development and testing

Load the checked-in files directly with **Load unpacked**. Run the tests with Node.js 22 or later and a current version of Google Chrome.

```sh
node tests/chrome.mjs
```

The tests use a temporary Chrome profile and a local HTTP server. If Chrome is installed outside its default location, set the `CHROME_PATH` environment variable to its executable path.

To update the domain data, refresh `third_party/public-suffix-list.dat` from the official source. To change the ad filter list, edit the ad domains in `scripts/generate-rules.mjs`. After either change, regenerate the rules. [Official Public Suffix List](https://publicsuffix.org/list/)

```sh
node scripts/generate-rules.mjs
```

### Chrome Web Store packaging

On Windows, run these commands from the repository root.

```powershell
New-Item -ItemType Directory -Force dist | Out-Null
$files = Get-ChildItem extension -Exclude _metadata
Compress-Archive -Path $files.FullName -DestinationPath dist/anti-advertisement-0.2.0.zip -Force
```

On macOS or Linux, run these commands from the repository root. The ZIP must contain `manifest.json` at its root.

```sh
mkdir -p dist
(cd extension && zip -r ../dist/anti-advertisement-0.2.0.zip . -x '_metadata/*')
```

The extension uses `declarativeNetRequest` to block requests, `storage` to remember settings, `activeTab` to identify the site and show block reasons for the active tab when the popup opens, and `alarms` to expire site pauses. HTTP/HTTPS content scripts detect click-driven navigation. [Privacy policy](PRIVACY.md) · [Chrome Web Store submission guide](https://developer.chrome.com/docs/webstore/publish/)
