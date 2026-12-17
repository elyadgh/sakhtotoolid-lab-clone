# sakhtotoolid-lab-clone

کلون و آرشیو استاتیک شبیه‌سازهای تعاملی مهندسی ساخت و تولید (`https://sakhtotoolid.ir/lab/`).

## قابلیت‌ها
- استخراج خودکار لینک‌های شبیه‌سازها از صفحه `/lab/`
- دانلود فایل‌های HTML، CSS، JS و تصاویر داخلی و تبدیل لینک‌ها به نسبی (برای اجرا روی GitHub Pages و به‌صورت آفلاین)
- همراه با GitHub Action آماده برای اجرای خودکار کلونر و پوش کردن فایل‌ها داخل همین ریپازیتوری

## اجرای خودکار با GitHub Actions
1. در این ریپازیتوری به تب **Actions** برو.
2. ورک‌فلو **Clone Lab Site** را انتخاب کن و روی **Run workflow** بزن.
3. بعد از اتمام اجرا، تمام صفحات شبیه‌سازها در پوشه `docs/` قرار می‌گیرند.
4. برای دیپلوی، در **Settings -> Pages** گزینه `Deploy from a branch` و پوشه `/docs` را انتخاب کن.

## اجرای دستی در لوکال
```powershell
pip install requests beautifulsoup4
python clone_lab.py
```
