# سجل المراجعة الشاملة — صفحة/مسار/جدول/قائمة

> هذا سجل تنفيذ مرحلي على فرع الإصلاح فقط. وجود بند في الجدول لا يعني أنه اجتاز المراجعة. لا تُعدّل قاعدة الإنتاج ولا تُشغّل migrations هنا. تُسجل النتائج بعد فحص المصدر والاختبارات، مع فصل الفحص الساكن عن اختبار التشغيل الحقيقي.

## قواعد الإغلاق

لا يُغلق أي بند إلا بعد:
1. تتبع الواجهة من المستخدم حتى endpoint والخدمة وقاعدة البيانات، ثم تتبع الاستجابة والرسائل العكسية.
2. فحص الحقول والأزرار والقوائم والفلاتر والبحث والترقيم والحالات الفارغة والتحميل والأخطاء على الهاتف وسطح المكتب.
3. فحص صلاحيات المستخدم وملكية المتجر وحدود المستأجر، والتحقق من المدخلات ومعدل الطلبات والتزامن وإعادة الإرسال.
4. فحص كل جدول ذي صلة: الأعمدة والأنواع والقيم الافتراضية وNOT NULL وCHECK وUNIQUE والفهارس وFK وON DELETE/UPDATE، ومقارنة schema.ts وschema.sql وdbBootstrap.ts وSupabase schema/migrations.
5. إضافة/تحديث اختبارات تغطي الحالات الطبيعية والسلبية وحدود الإدخال، وتشغيلها فعلياً حيث تتوفر البيئة.
6. توثيق ما لم يمكن اختباره بسبب غياب الأسرار أو الخدمات الخارجية أو قاعدة اختبار.

## خريطة الصفحات والتنقل

| الصفحة / المسار | المكونات والاعتماديات الرئيسية | الحالة |
|---|---|---|
| `/` الواجهة العامة | StorefrontPage | لم تبدأ المراجعة التفصيلية |
| `/merchant-login` و`/admin` و`/store-admin` | MerchantAdminPortal داخل App.tsx | قيد المراجعة الأولية |
| `/merchant-dashboard` | StoreAdminPage | لم تبدأ المراجعة التفصيلية |
| `/admin/stores` و`/super-admin` | AdminStoresPage + AdminStoreDetailView + AdminOrderDetailView | لم تبدأ المراجعة التفصيلية |
| `/admin/health` | AdminHealthPage + healthService | لم تبدأ المراجعة التفصيلية |
| `/admin/tables` | AdminTablesPage + tablesReportService | إصلاح حجب القيم المتداخلة منفذ؛ المراجعة الشاملة مفتوحة |
| `/admin/erd` | AdminErdPage + schema | لم تبدأ المراجعة التفصيلية |
| `/admin/exports` | AdminExportsPage + exportService + backupService | مراجعة جزئية؛ الاستعادة النهائية مفتوحة |
| `/set-password` | SetPasswordPage + مسارات تغيير/تعيين كلمة المرور | لم تبدأ المراجعة التفصيلية |
| `/track/:orderNumber` | TrackOrderPage + tracking endpoints | إصلاحات خصوصية جزئية؛ المراجعة الشاملة مفتوحة |
| `/store/:identifier` و`/wa/:phone` | StorefrontPage + catalog/order/bot/rating APIs | إصلاحات جزئية؛ المراجعة الشاملة مفتوحة |
| `/privacy` و`/data-deletion` | LegalPages | لم تبدأ المراجعة التفصيلية |
| شريط عام/Offline | SuperAdminGlobalBar + OfflineIndicator + PWA | مراجعة جزئية |

## الوحدة 1 — تسجيل التاجر والهوية والموافقة

### النتيجة الأولية المثبتة من المصدر
- واجهة تسجيل الدخول في `src/App.tsx` ما زالت تعتمد رقم الهاتف وWhatsApp OTP عبر `/api/auth/request-otp` و`/api/auth/open-register` و`/api/auth/verify-otp`.
- توجد مسارات دخول قديمة إضافية: `/api/auth/login` لكلمة المرور و`/api/auth/verify-2fa`، ومسار `/api/auth/register-merchant`، وصفحة `SetPasswordPage`. لذلك مسارات الهوية ليست موحدة حالياً.
- `merchant_accounts` هو سجل مالك المتجر/المدير الرئيسي في PostgreSQL، بينما `users` و`store_admins` وFirebase Auth وSupabase mirror تشكل مسارات هوية إضافية. يلزم تعريف مصدر هوية واحد وربط آمن قبل إزالة القديم.
- طلب OTP الحالي مربوط بحساب ورقم تحدٍ في `two_factor_codes`، بمهلة 5 دقائق وحد 5 محاولات بحسب كود الخدمة، مع rate limiting على endpoints. هذا لا يساوي بعد تدفق Email OTP المعتمد.
- واجهة العميل ترسل `cleanedOtp` بعد تحويل الأرقام العربية والفارسية إلى ASCII؛ تمت معالجة ذلك في هذا الفرع، وأضيف اختبار عقد ثابت. لم يتم تشغيل الاختبار فعلياً بعد.
- لا توجد في dependencies الحالية مكتبة Supabase JS أو Resend؛ هذا لا يمنع استخدام REST لاحقاً لكنه يؤكد أن تدفق Email OTP المعتمد لم يُنفذ في هذا الفرع بعد.
- مخطط Supabase الحالي يحتوي جدول `otp_challenges` بحقل `code` نصي؛ لا يجوز تحويله إلى مسار إنتاجي أو تخزين رموز بريدية خام. مسار OTP الحالي الموثق في الخدمة يستخدم hash داخل `two_factor_codes` في PostgreSQL.

### قرارات مطلوبة التنفيذ (لا تُغيّر دون توثيق)
- طريقة الدخول النهائية: Email OTP فقط، دون كلمات مرور أو Magic Links.
- Supabase Auth مصدر هوية البريد، وResend ناقل البريد عبر إعداد SMTP المناسب.
- لا تُشترى خدمة مدفوعة أو اشتراك جديد؛ لا تُطلب مفاتيح عبر المحادثة.
- يلزم ربط verified Supabase Auth user بهوية merchant_accounts بمعرّف ثابت، لا بالاسم أو رقم الهاتف وحده.
- لا يُمنح حساب التاجر صلاحية لوحة المتجر قبل موافقة الإدارة، ولا تُنشأ هوية مدير رئيسي اعتماداً على رقم هاتف ثابت داخل كود عام.
- الانتقال يجب أن يحافظ على الحسابات القائمة والجلسات النشطة وفق خطة انتهاء/إبطال، ولا يُحذف أي جدول أو مسار قديم قبل إثبات عدم استخدامه وخطة ترحيل آمنة.

### ملاحظات التدقيق الأولي — تحتاج معالجة ضمن إعادة تصميم الهوية
- **تعارض مع القرار المعتمد:** الواجهة ومسارات `/api/auth/request-otp` و`/api/auth/open-register` و`/api/auth/verify-otp` ما زالت تستخدم الهاتف/WhatsApp، بينما القرار النهائي هو Email OTP فقط.
- توجد مسارات قديمة لكلمة المرور و2FA (`/api/auth/login`, `/api/auth/verify-2fa`, `/api/auth/register-merchant`, `/api/auth/change-password`) وصفحة `/set-password`. لا تُحذف قبل تتبع كل استدعاء ورسم خطة ترحيل الجلسات، لكنها يجب ألا تبقى بدائل تسجيل دخول بعد اكتمال الانتقال.
- حساب المالك الجديد يُنشأ بحالة pending أثناء طلب OTP، وطلب المتجر يُنشأ بحالة `awaiting_phone_verification` ثم يُحوّل إلى `pending` داخل transaction عند استهلاك تحدي OTP. قائمة طلبات المتاجر تعرض `pending` فقط، وهذا يمنع ظهور طلب المتجر قبل التحقق. لكن قائمة التجار تعرض كل المالكين، ومسار قرار الإدارة يقبل approve/reject دون شرط تحقق صريح مستقل محفوظ على الحساب؛ يلزم إضافة حالة تحقق موثوقة وربط موافقة الحساب بها، لا الاكتفاء بوجود تحدٍ مستهلك.
- `merchant_accounts.email` موجود لكنه يبدأ فارغاً للحسابات الجديدة، ولا يوجد في مخطط Drizzle حقل واضح لـ `supabase_user_id` أو `email_verified_at`. لذلك لا يمكن تحويل تسجيل الدخول إلى Supabase Email OTP بأمان بمجرد تغيير نصوص الواجهة؛ يجب تصميم ربط هوية ثابت ومهاجرة additive مع حماية التكرار.
- جدول Supabase `otp_challenges` يحتوي رمزاً نصياً في عمود `code`، كما أن دوال `request_otp/verify_otp` القديمة ما زالت ضمن ملف schema. يجب إثبات أنها غير مستخدمة ومنعها من أن تصبح مساراً موازياً؛ لا تستخدمها لتدفق البريد.
- تحقق أولي من عقد التحقق الحالي: 12/12 assertions ساكنة نجحت عند فحص المصدر مباشرة، وتشمل تطبيع الأرقام، حد الستة أرقام، rate limit، ربط challenge بالحساب، expiry، حد المحاولات، المقارنة constant-time، والتحقق الحي من حالة الحساب. هذا ليس تشغيل npm script أو اختبار تكامل.
- **إصلاحات واجهة/تحقق منفذة:** الواجهة ترسل الآن `cleanedOtp` بعد تطبيع الأرقام بدلاً من قيمة الحقل الخام، وصُححت عبارة «بدون حظر» إلى توضيح أن المحاولات محدودة لحماية الحساب، واستُبدل وصف «إظهار الكود» بنص واضح عن إرسال رمز التحقق. أضيف `test:merchant-login-contract` وربط في workflow. لا توجد نتيجة تشغيل CI مؤكدة بعد.
- تبقى تسمية قناة الهاتف/WhatsApp مؤقتة إلى حين إتمام انتقال Email OTP، ولا يُعد هذا الإصلاح ترحيلاً لنظام الدخول.

### قائمة التدقيق التفصيلية
- [ ] توحيد إنشاء الحساب وطلب OTP والتحقق وتسجيل الدخول وتسجيل الخروج.
- [ ] حسم معنى تسجيل التاجر: إنشاء merchant account فقط، ثم موافقة الإدارة، ثم إنشاء store application؛ وعدم إنشاء متجر قبل الموافقة.
- [ ] تدقيق تسريب وجود الحساب عبر رسائل الخطأ وتوقيت الاستجابة.
- [ ] تدقيق التحقق من البريد، انتهاء الرمز، إعادة الإرسال، منع إعادة الاستخدام، محاولات التخمين، قفل الحساب، وrate limit لكل IP وحساب وبريد.
- [ ] تدقيق concurrency عند إصدار رمزين أو التحقق المتزامن من الرمز نفسه.
- [ ] تدقيق session signing/rotation/revocation/cookie أو التخزين الحالي، وتسجيل الخروج، ومدة الجلسة، وتغيير الدور أو تعليق الحساب.
- [ ] تدقيق صلاحية pending/rejected/suspended/disabled، وعدم تحويل pending إلى approved من جهة العميل.
- [ ] تدقيق حساب super_admin وFirebase admin allowlist وأي رفع صلاحيات تلقائي.
- [ ] تدقيق جميع رسائل الواجهة والنصوص القديمة التي تشير إلى واتساب/SMS/كلمة مرور/«بدون حظر».
- [ ] تدقيق حقول التسجيل: الاسم والبريد ورقم الهاتف واسم المتجر والنوع، مع التحقق نفسه على الخادم.
- [ ] تدقيق /api/me والبيانات المعادة وإخفاء الهاتف والهوية.
- [ ] تدقيق صفحة تعيين كلمة المرور القديمة وعزلها أو ترحيلها بعد إثبات عدم استخدامها.
- [ ] إضافة اختبارات تكامل لخدمة هوية حقيقية ببيئة اختبار قبل تفعيل Email OTP.

### الملفات والمسارات المرتبطة
- `src/App.tsx`, `src/lib/firebase.ts`, `src/lib/firebase-admin.ts`, `src/middleware/auth.ts`
- `src/server/securityService.ts`, `src/server/routes.ts`, `src/db/schema.ts`, `src/server/dbBootstrap.ts`
- `src/pages/SetPasswordPage.tsx`, `supabase/schema.sql`, `schema.sql`, `src/server/supabaseClient.ts`
- endpoints: `/api/auth/*`, `/api/admin/auth/*`, `/api/me`, `/api/merchant/create-store`, `/api/merchant/store-application/me`, `/api/admin/store-applications/*`, `/api/admin/merchants/*`.

## سجل جداول PostgreSQL — 34 جدولاً في Drizzle schema

| # | الجدول | العلاقات/المجال الذي يجب تدقيقه | الحالة |
|---:|---|---|---|
| 1 | `api_rate_limits` | مفاتيح التجزئة، انتهاء النوافذ، الذرية وتعدد النسخ | مفتوح |
| 2 | `users` | هوية Firebase/العميل، uid والبريد والدور والربط | مفتوح |
| 3 | `stores` | المالك والرمز والحالة والقنوات وإعدادات المتجر | مفتوح |
| 4 | `store_admins` | عضوية المالك وربط users والمتجر | مفتوح |
| 5 | `merchant_accounts` | هوية التاجر/المشرف والموافقة والقفل والمتجر | مفتوح |
| 6 | `two_factor_codes` | hash الرمز، attempts، expiry، consume، التزامن | مفتوح |
| 7 | `system_settings` | تشفير الإعدادات ومفاتيحها وصلاحيات الوصول | مفتوح |
| 8 | `admin_alerts` | إشعارات الموافقة وحالة المعالجة وعدم كشف البيانات | مفتوح |
| 9 | `store_applications` | طلب المتجر ومراحل التحقق والموافقة والتكرار | مفتوح |
| 10 | `audit_logs` | سلامة السجل والخصوصية والكتابة والفشل | مفتوح |
| 11 | `backup_logs` | سلامة النسخ والتحقق والتنزيل والاستعادة | مفتوح |
| 12 | `store_social_links` | ملكية الروابط وصحة URL ومزامنتها | مفتوح |
| 13 | `categories` | مستويات 1/2، parent، store tenant، الحذف | مفتوح |
| 14 | `product_templates` | القوالب والقطاعات والتكرار | مفتوح |
| 15 | `units` | الوحدات والقيود والمرجع | مفتوح |
| 16 | `products` | category/store tenant والسعر والحالة والحذف | مفتوح |
| 17 | `attributes` | الخصائص العامة والملكية والنطاق | مفتوح |
| 18 | `attribute_values` | FK والتكرار والقيم غير المستخدمة | مفتوح |
| 19 | `category_attributes` | ربط خصائص المجموعة وحدود المتجر | مفتوح |
| 20 | `product_variants` | product/store consistency والخيارات والسعر | مفتوح |
| 21 | `customers` | هوية القناة وبيانات الاتصال وإحصاءات الطلبات | مفتوح |
| 22 | `orders` | حالة الطلب والدفع والخصم والتكرار والتاريخ | مفتوح |
| 23 | `order_items` | snapshot السعر/التكلفة والمنتج/variant | مفتوح |
| 24 | `order_status_history` | التسلسل الزمني والكاتب وعدم التعديل | مفتوح |
| 25 | `expenses` | ملكية المتجر والمبلغ والتاريخ والأرشفة | مفتوح |
| 26 | `revenues` | المصدر والربط بالطلب والتكرار | مفتوح |
| 27 | `coupons` | الصلاحية والاستخدام والحدود والتراجع عند الرفض | مفتوح |
| 28 | `reviews` | إثبات الطلب والعميل والتكرار والموافقة | مفتوح |
| 29 | `notifications` | recipient/store scope والقراءة وعدم التسريب | مفتوح |
| 30 | `bot_channels` | provider credentials/test mode/unique channel | مفتوح |
| 31 | `bot_flows` | تطابق إعدادات الواجهة مع محرك البوت | مفتوح |
| 32 | `favorites` | هوية العميل والتكرار وربط المنتج/المتجر | مفتوح |
| 33 | `global_sectors` | صلاحية الإدارة ومزامنة قوالب القطاعات | مفتوح |
| 34 | `product_ratings` | إثبات الطلب والتقييم الفريد وتجميع المعدلات | مفتوح |

## قوائم الفحص الشاملة لكل صفحة
تُراجع كل قائمة/جدول بيانات في الواجهات الإدارية والتجارية بهذه البنود:
- [ ] مصدر البيانات، query، tenant scope، pagination، sort، filter، search، refresh.
- [ ] أعمدة العرض وترتيبها وتسمياتها العربية والقيم الحساسة المخفية.
- [ ] أزرار الصف والإجراءات الجماعية، الصلاحية، التأكيد، منع double-submit.
- [ ] حالة loading/empty/error/partial failure، ورسالة النجاح بعد تأكيد الخادم فقط.
- [ ] ثبات النتائج بعد refresh وتعدد التبويبات وانقطاع الشبكة.
- [ ] سلامة التصدير والطباعة والروابط المباشرة.
- [ ] توافق الجوال والاتجاه RTL وإمكانية الوصول والتركيز ولوحة المفاتيح.

## بقية الوحدات — ترتيب المراجعة

| الترتيب | الوحدة | الصفحات/المكونات/endpoints الأساسية | الحالة |
|---:|---|---|---|
| 2 | موافقات التاجر والمتجر | AdminStoresPage، AdminStoreDetailView، store applications، admin merchants/stores | مفتوح |
| 3 | لوحة التاجر العامة | StoreAdminPage، overview/settings/audit logs | مفتوح |
| 4 | إدارة الأقسام والهرمية | CatalogHierarchyManager، AdminSectorsManager، categories/sectors APIs | مفتوح |
| 5 | المنتجات والمتغيرات | products، attributes، variants، ProductVisual | مفتوح |
| 6 | الطلبات والدفع والتتبع | orders/order_items/history، TrackOrderPage، payment/receipt/cancel | مراجعة جزئية |
| 7 | العملاء والتقييمات والكوبونات | customers/reviews/ratings/coupons/favorites | مفتوح |
| 8 | البوت والقنوات والتكاملات | botEngine، botFlows، botChannels، adapters، webhooks، simulator | مراجعة جزئية |
| 9 | المصروفات والإيرادات | expenses/revenues وإجراءات الواجهة والتقارير | مفتوح |
| 10 | الإشعارات وسجل التدقيق | notifications/audit_logs/admin_alerts | مفتوح |
| 11 | لوحة الإدارة والصحة وERD والجداول | AdminHealthPage/AdminErdPage/AdminTablesPage | جزئي |
| 12 | التصدير والنسخ والاستعادة | AdminExportsPage/backupService/exportService | جزئي |
| 13 | الخصوصية وحذف البيانات | LegalPages ومسارات الحذف والاحتفاظ | مفتوح |
| 14 | PWA والأداء والتشغيل | service worker/cache/bootstrap/env/rate limits | جزئي |

## حدود ما أُنجز حتى الآن
- تم إجراء جرد أولي لمداخل التنقل: 13 مساراً/عائلة صفحة، و34 جدول Drizzle، و101 route handler في routes.ts.
- تم تعديل إرسال رمز OTP من واجهة التاجر لاستخدام النسخة المطبّعة من الأرقام، وإضافة static regression check وربطه بـ CI.
- هذا لا يعني أن تسجيل الدخول أصبح Email OTP؛ تدفق الهاتف/WhatsApp القديم ما زال موجوداً ويحتاج إعادة تصميم آمنة وفق القرار أعلاه.
- لم تُشغّل الاختبارات أو TypeScript أو build في بيئة فعلية بعد، ولم يتم الاتصال بقاعدة بيانات.
- لم يتم تعديل main أو الدمج أو النشر أو تشغيل migrations أو تغيير بيانات قاعدة الإنتاج.
