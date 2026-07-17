# MONOMI OS Online

این نسخه برای استفاده هم‌زمان محمد و عرشیا ساخته شده و شامل:
- ورود با ایمیل و رمز
- دیتابیس مشترک PostgreSQL
- Row Level Security
- همگام‌سازی Realtime
- پروژه‌ها، هزینه‌ها، دستمزدها، تجهیزات و تنظیمات مشترک
- آماده انتشار روی Vercel

## راه‌اندازی

### 1) ساخت Supabase
1. در Supabase یک Project بسازید.
2. SQL Editor را باز کنید.
3. محتوای `supabase/schema.sql` را اجرا کنید.
4. از Project Settings > API این دو مقدار را بردارید:
   - Project URL
   - anon public key

### 2) تنظیم پروژه
فایل `.env.example` را به `.env` تغییر نام دهید و مقادیر را وارد کنید:

VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...

### 3) اجرای محلی
Node.js نصب باشد:

npm install
npm run dev

### 4) ساخت حساب‌ها
در صفحه ورود، محمد و عرشیا هر کدام با ایمیل خود Sign up کنند.
در صورت فعال بودن Confirm Email، ایمیل‌ها را تایید کنند.

### 5) اتصال دو کاربر به Workspace مشترک
در انتهای `supabase/schema.sql` یک بلوک SQL کامنت‌شده وجود دارد.
ایمیل محمد و عرشیا را جایگزین کنید و همان بلوک را یک بار اجرا کنید.

### 6) انتشار روی Vercel
- پروژه را در GitHub آپلود کنید.
- در Vercel گزینه Import Project را بزنید.
- دو Environment Variable بالا را در Vercel وارد کنید.
- Deploy را بزنید.

نکته امنیتی:
کلید Service Role را هرگز در فایل `.env` فرانت‌اند یا Vercel قرار ندهید. فقط anon key برای این پروژه لازم است.
