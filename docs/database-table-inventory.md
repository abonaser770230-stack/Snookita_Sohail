# جرد قاعدة البيانات — مخطط Drizzle

> جرد ساكن مستخرج من `src/db/schema.ts` على فرع الإصلاح. لا يثبت أن قاعدة الإنتاج مطابقة لهذا المخطط؛ يلزم لاحقاً مقارنة فعلية read-only مع PostgreSQL وSupabase schema والمigrations.

عدد الجداول: 34

## 1. `apiRateLimits`

**الأعمدة (5):** `bucket` (text), `key_hash` (text), `window_started_at` (timestamp), `request_count` (integer), `expires_at` (timestamp)

**العلاقات:** لا توجد FK مصرح بها في Drizzle.

**الفهارس المعلنة:** UNIQUE `api_rate_limits_bucket_key_idx`

## 2. `users`

**الأعمدة (6):** `id` (serial), `uid` (text), `email` (text), `name` (text), `role` (text), `created_at` (timestamp)

**العلاقات:** لا توجد FK مصرح بها في Drizzle.

**الفهارس المعلنة:** لا يوجد index callback معلن.؛ unique columns: 1

## 3. `stores`

**الأعمدة (37):** `id` (serial), `store_code` (text), `slug` (text), `store_type` (text), `name` (text), `description` (text), `logo_url` (text), `cover_url` (text), `owner_phone` (text), `phone` (text), `whatsapp` (text), `address` (text), `location_url` (text), `delivery_fee` (numeric), `min_order` (numeric), `delivery_time_text` (text), `is_open` (boolean), `emergency_locked` (boolean), `opening_time` (text), `closing_time` (text), `wallet_enabled` (boolean), `wallet_type` (text), `wallet_number` (text), `wallet_numbers_json` (jsonb), `notify_telegram_chat_id` (text), `notify_whatsapp_phone` (text), `notify_sms_phone` (text), `notify_call_enabled` (boolean), `rating_avg` (numeric), `rating_count` (integer), `status` (text), `owner_uid` (text), `owner_email` (text), `test_mode` (boolean), `bot_enabled` (boolean), `app_enabled` (boolean), `created_at` (timestamp)

**العلاقات:** لا توجد FK مصرح بها في Drizzle.

**الفهارس المعلنة:** لا يوجد index callback معلن.؛ unique columns: 2

## 4. `storeAdmins`

**الأعمدة (6):** `id` (serial), `store_id` (integer), `user_id` (integer), `email` (text), `role` (text), `created_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade; `users.id` — ON DELETE set null

**الفهارس المعلنة:** UNIQUE `store_admins_store_email_idx`

## 5. `merchantAccounts`

**الأعمدة (15):** `id` (serial), `store_id` (integer), `role` (text), `name` (text), `phone` (text), `email` (text), `username` (text), `password_hash` (text), `approval_status` (text), `must_change_password` (boolean), `two_factor_enabled` (boolean), `failed_attempts` (integer), `locked_until` (timestamp), `is_active` (boolean), `created_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade

**الفهارس المعلنة:** لا يوجد index callback معلن.؛ unique columns: 1

## 6. `twoFactorCodes`

**الأعمدة (10):** `id` (serial), `account_id` (integer), `code_hash` (text), `expires_at` (timestamp), `attempts` (integer), `consumed` (boolean), `whatsapp_status` (text), `sms_status` (text), `failure_reason` (text), `created_at` (timestamp)

**العلاقات:** `merchantAccounts.id` — ON DELETE cascade

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 7. `systemSettings`

**الأعمدة (4):** `id` (serial), `key` (text), `value_encrypted` (text), `updated_at` (timestamp)

**العلاقات:** لا توجد FK مصرح بها في Drizzle.

**الفهارس المعلنة:** لا يوجد index callback معلن.؛ unique columns: 1

## 8. `adminAlerts`

**الأعمدة (12):** `id` (serial), `account_id` (integer), `alert_type` (text), `title` (text), `body` (text), `sms_sender` (text), `sms_recipient` (text), `sms_status` (text), `resolved_action` (text), `is_resolved` (boolean), `resolved_at` (timestamp), `created_at` (timestamp)

**العلاقات:** `merchantAccounts.id` — ON DELETE cascade

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 9. `storeApplications`

**الأعمدة (14):** `id` (serial), `owner_account_id` (integer), `store_name` (text), `store_type` (text), `phone` (text), `address` (text), `description` (text), `social_links_json` (jsonb), `wallet_numbers_json` (jsonb), `status` (text), `reviewed_by` (text), `reviewed_at` (timestamp), `decision_note` (text), `created_at` (timestamp)

**العلاقات:** `merchantAccounts.id` — ON DELETE cascade

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 10. `auditLogs`

**الأعمدة (9):** `id` (serial), `store_id` (integer), `actor_identifier` (text), `actor_role` (text), `action` (text), `target_type` (text), `target_id` (text), `details` (text), `created_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE set null

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 11. `backupLogs`

**الأعمدة (7):** `id` (serial), `file_name` (text), `trigger` (text), `status` (text), `tables_count` (integer), `records_count` (integer), `created_at` (timestamp)

**العلاقات:** لا توجد FK مصرح بها في Drizzle.

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 12. `storeSocialLinks`

**الأعمدة (5):** `id` (serial), `store_id` (integer), `platform` (text), `url` (text), `is_active` (boolean)

**العلاقات:** `stores.id` — ON DELETE cascade

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 13. `categories`

**الأعمدة (11):** `id` (serial), `store_id` (integer), `parent_id` (integer), `level` (integer), `name` (text), `emoji` (text), `color_hex` (text), `bg_hex` (text), `image_url` (text), `sort_order` (integer), `is_active` (boolean)

**العلاقات:** `stores.id` — ON DELETE cascade

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 14. `productTemplates`

**الأعمدة (17):** `id` (serial), `store_type` (text), `parent_category_key` (text), `parent_category_name` (text), `parent_category_emoji` (text), `category_key` (text), `category_name` (text), `category_emoji` (text), `color_hex` (text), `bg_hex` (text), `name` (text), `emoji` (text), `unit` (text), `default_price` (numeric), `default_cost` (numeric), `description` (text), `image_url` (text)

**العلاقات:** لا توجد FK مصرح بها في Drizzle.

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 15. `units`

**الأعمدة (3):** `id` (serial), `name` (text), `created_at` (timestamp)

**العلاقات:** لا توجد FK مصرح بها في Drizzle.

**الفهارس المعلنة:** لا يوجد index callback معلن.؛ unique columns: 1

## 16. `products`

**الأعمدة (17):** `id` (serial), `store_id` (integer), `category_id` (integer), `template_id` (integer), `unit_id` (integer), `unit_name` (text), `name` (text), `emoji` (text), `description` (text), `price` (numeric), `old_price` (numeric), `cost_price` (numeric), `image_url` (text), `thumb_url` (text), `is_featured` (boolean), `is_active` (boolean), `created_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade; `categories.id` — ON DELETE cascade; `productTemplates.id` — ON DELETE set null; `units.id` — ON DELETE set null

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 17. `attributes`

**الأعمدة (4):** `id` (serial), `name` (text), `sort_order` (integer), `created_at` (timestamp)

**العلاقات:** لا توجد FK مصرح بها في Drizzle.

**الفهارس المعلنة:** لا يوجد index callback معلن.؛ unique columns: 1

## 18. `attributeValues`

**الأعمدة (4):** `id` (serial), `attribute_id` (integer), `value` (text), `sort_order` (integer)

**العلاقات:** `attributes.id` — ON DELETE cascade

**الفهارس المعلنة:** UNIQUE `attr_values_attr_val_idx`

## 19. `categoryAttributes`

**الأعمدة (3):** `id` (serial), `category_id` (integer), `attribute_id` (integer)

**العلاقات:** `categories.id` — ON DELETE cascade; `attributes.id` — ON DELETE cascade

**الفهارس المعلنة:** UNIQUE `cat_attr_unique_idx`

## 20. `productVariants`

**الأعمدة (8):** `id` (serial), `product_id` (integer), `store_id` (integer), `attributes_json` (jsonb), `label` (text), `price` (numeric), `is_active` (boolean), `updated_at` (timestamp)

**العلاقات:** `products.id` — ON DELETE cascade; `stores.id` — ON DELETE cascade

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 21. `customers`

**الأعمدة (14):** `id` (serial), `store_id` (integer), `channel` (text), `external_id` (text), `name` (text), `phone` (text), `address` (text), `current_step` (text), `step_data_json` (jsonb), `cart_json` (jsonb), `total_orders` (integer), `total_spent` (numeric), `created_at` (timestamp), `updated_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade

**الفهارس المعلنة:** UNIQUE `customers_store_channel_ext_idx`

## 22. `orders`

**الأعمدة (26):** `id` (serial), `order_number` (text), `store_id` (integer), `customer_id` (integer), `channel` (text), `customer_name` (text), `customer_phone` (text), `customer_address` (text), `items` (jsonb), `subtotal` (numeric), `delivery_fee` (numeric), `discount` (numeric), `coupon_code` (text), `total` (numeric), `profit` (numeric), `status` (text), `payment_method` (text), `wallet_type` (text), `payment_reference` (text), `payment_receipt_url` (text), `payment_status` (text), `cancel_request_note` (text), `escalation_sent` (boolean), `client_request_id` (text), `created_at` (timestamp), `updated_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade; `customers.id` — ON DELETE set null

**الفهارس المعلنة:** UNIQUE `orders_store_client_req_idx`؛ unique columns: 1

## 23. `orderItems`

**الأعمدة (10):** `id` (serial), `order_id` (integer), `product_id` (integer), `variant_id` (integer), `variant_label` (text), `product_name` (text), `price_at_purchase` (numeric), `cost_price` (numeric), `quantity` (integer), `profit_per_item` (numeric)

**العلاقات:** `orders.id` — ON DELETE cascade; `products.id` — ON DELETE set null; `productVariants.id` — ON DELETE set null

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 24. `orderStatusHistory`

**الأعمدة (6):** `id` (serial), `order_id` (integer), `status` (text), `note` (text), `changed_by` (text), `created_at` (timestamp)

**العلاقات:** `orders.id` — ON DELETE cascade

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 25. `expenses`

**الأعمدة (8):** `id` (serial), `store_id` (integer), `title` (text), `category` (text), `amount` (numeric), `note` (text), `expense_date` (text), `created_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 26. `revenues`

**الأعمدة (7):** `id` (serial), `store_id` (integer), `order_id` (integer), `amount` (numeric), `profit` (numeric), `source` (text), `created_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade; `orders.id` — ON DELETE set null

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 27. `coupons`

**الأعمدة (10):** `id` (serial), `store_id` (integer), `code` (text), `discount_type` (text), `discount_value` (numeric), `min_order` (numeric), `usage_count` (integer), `max_usage` (integer), `is_active` (boolean), `expires_at` (text)

**العلاقات:** `stores.id` — ON DELETE cascade

**الفهارس المعلنة:** UNIQUE `coupons_store_code_idx`

## 28. `reviews`

**الأعمدة (7):** `id` (serial), `store_id` (integer), `order_id` (integer), `customer_name` (text), `rating` (integer), `comment` (text), `created_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade; `orders.id` — ON DELETE set null

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 29. `notifications`

**الأعمدة (10):** `id` (serial), `store_id` (integer), `order_id` (integer), `recipient_type` (text), `channel` (text), `title` (text), `body` (text), `status` (text), `is_read` (boolean), `created_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade; `orders.id` — ON DELETE set null

**الفهارس المعلنة:** لا يوجد index callback معلن.

## 30. `botChannels`

**الأعمدة (11):** `id` (serial), `store_id` (integer), `channel` (text), `phone_number_or_page_id` (text), `access_token_encrypted` (text), `webhook_verify_token` (text), `display_name` (text), `is_active` (boolean), `is_bot_on` (boolean), `test_mode` (boolean), `updated_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade

**الفهارس المعلنة:** UNIQUE `bot_channels_store_channel_idx`

## 31. `botFlows`

**الأعمدة (5):** `id` (serial), `store_id` (integer), `step` (text), `message_template_ar` (text), `buttons_json` (jsonb)

**العلاقات:** `stores.id` — ON DELETE cascade

**الفهارس المعلنة:** UNIQUE `bot_flows_store_step_idx`

## 32. `favorites`

**الأعمدة (5):** `id` (serial), `customer_id` (integer), `store_id` (integer), `product_id` (integer), `created_at` (timestamp)

**العلاقات:** `customers.id` — ON DELETE cascade; `stores.id` — ON DELETE cascade; `products.id` — ON DELETE cascade

**الفهارس المعلنة:** UNIQUE `favorites_customer_product_idx`

## 33. `globalSectors`

**الأعمدة (8):** `id` (serial), `key` (text), `label` (text), `emoji` (text), `image_url` (text), `is_builtin` (boolean), `categories_json` (jsonb), `created_at` (timestamp)

**العلاقات:** لا توجد FK مصرح بها في Drizzle.

**الفهارس المعلنة:** لا يوجد index callback معلن.؛ unique columns: 1

## 34. `productRatings`

**الأعمدة (8):** `id` (serial), `store_id` (integer), `order_id` (integer), `product_id` (integer), `customer_name` (text), `rating` (integer), `comment` (text), `created_at` (timestamp)

**العلاقات:** `stores.id` — ON DELETE cascade; `orders.id` — ON DELETE cascade; `products.id` — ON DELETE cascade

**الفهارس المعلنة:** UNIQUE `product_ratings_order_product_idx`

## نقاط سلامة عامة يجب تدقيقها مقابل قاعدة البيانات الفعلية

- ON DELETE CASCADE واسع الاستخدام، لذلك أي حذف متجر/مالك/طلب/منتج قد يمتد إلى سجلات مرتبطة. لا تُشغّل أي حذف أثناء المراجعة.
- وجود FK في Drizzle لا يثبت وجوده في PostgreSQL؛ يجب مقارنة `schema.ts` و`schema.sql` و`dbBootstrap.ts` وملفات migrations ومخطط قاعدة الاختبار.
- يجب تدقيق الفهارس الفريدة والفهارس الجزئية، وCHECK constraints، وNOT NULL، وDEFAULT، وsequence ownership/grants، وtriggers/functions/RLS/grants؛ جرد الأعمدة وحده غير كافٍ.
- يجب تدقيق حدود المتجر (store_id) في كل استعلام وFK مركب، لأن FK على id منفرد لا يضمن تطابق store_id بين parent/child.
- Supabase schema منفصل عن Drizzle PostgreSQL؛ لا تفترض تكافؤهما.


## مقارنة أولية بين المخططات

### PostgreSQL
- Drizzle `src/db/schema.ts`: 34 جدولاً.
- `schema.sql`: 35 جدولاً؛ الجدول الإضافي هو `otp_challenges`، وهو غير موجود في Drizzle schema. مسار OTP الحالي في PostgreSQL يستخدم `two_factor_codes`، لذلك يلزم تحديد ما إذا كان `otp_challenges` بقايا مسار قديم قبل أي حذف أو توحيد.
- `dbBootstrap.ts` يحتوي تعريفات CREATE TABLE متكررة لبعض الجداول (مثل `merchant_accounts`, `two_factor_codes`, `global_sectors`, `product_ratings`) عبر مسارات bootstrap مختلفة؛ يلزم التأكد من ترتيب التنفيذ وتوافق التعريفات، لا افتراض أن التكرار متطابق.

### Supabase
- `supabase/schema.sql` يعرّف 5 جداول فقط: `users`, `merchant_accounts`, `stores`, `otp_challenges`, `whatsapp_settings`.
- `supabaseClient.ts` يحتوي وظائف مزامنة إلى `categories`, `products`, `orders`, `order_items` رغم أن هذه الجداول غير معرفة في `supabase/schema.sql`. يلزم إما مخطط Supabase إضافي غير موجود هنا، أو وقف هذه المزامنة القديمة بعد إثبات عدم اعتماد أي واجهة عليها؛ لا تُعد المزامنة ناجحة لمجرد ابتلاع الخطأ.
- أسماء/حقول بعض الجداول ليست متطابقة بين PostgreSQL وSupabase؛ مثال: جدول Supabase `stores` يتضمن `owner_account_id` بينما جدول Drizzle stores لا يعرّف هذا العمود. يلزم mapping موثق أو إزالة mirror غير المستخدم.
- `supabase/schema.sql` يحتوي دوال قديمة `request_otp` و`verify_otp` وجدول `otp_challenges.code` يحفظ الرمز كنص واضح، والتحقق لا يطبق حد محاولات مماثلاً لخدمة PostgreSQL. الدوال مقيدة بـ REVOKE عن PUBLIC/anon/authenticated، ولا يوجد دليل في المصدر الحالي على استخدامها من التطبيق؛ يجب إبقاؤها dormant وعدم تشغيلها كمسار OTP بديل، ثم إزالتها فقط ضمن migration مخطط لها وبعد إثبات عدم الاستعمال.
- ملف Supabase يحتوي أيضاً DROP TRIGGER / DROP FUNCTION / DROP POLICY وإعادة إنشاء RLS policies؛ لا يُشغّل على قاعدة قائمة دون مراجعة migration آمنة وخطة rollback.

## مخاطر حذف/تبعيات يجب مراجعتها قبل أي قرار
- معظم جداول المتجر تستخدم ON DELETE CASCADE. حذف متجر قد يحذف merchant account المرتبط وcatalog/customers/orders/notifications/bot channels وغيرها. لا يُنفذ حذف فعلي ضمن هذا التدقيق.
- `order_items.product_id` و`variant_id` تستخدم ON DELETE SET NULL للمحافظة على snapshot عناصر الطلب، بينما `order_items.order_id` cascade؛ يجب الحفاظ على سجل الطلب المالي.
- `revenues.order_id` و`reviews.order_id` و`orders.customer_id` تستخدم SET NULL في بعض العلاقات؛ يجب التحقق من سلوك التقارير بعد حذف الطرف المرتبط.
- يجب مراجعة ON UPDATE، الفهارس الجزئية، unique constraints الفعلية، RLS, policies, grants, triggers, functions, sequences، لا الأعمدة وحدها.


## migrations ذات الأثر الحاذف — ممنوع تشغيلها ضمن المراجعة

تم فحص ملفات migrations الموجودة فقط، ولم يتم تنفيذها:
- `004_remove_staff_system.sql` (مكررة في `migrations/` و`supabase/migrations/`): تحذف صفوف staff من users وmerchant_accounts وstore_admins، وتحذف إعدادات `staff_perms:%` وجدول `permissions` وعمود `permissions_json`، وتغيّر قيود الأدوار.
- `005_remove_inventory_system.sql` (مكررة في المسارين): تحذف جدولي inventory وinventory_movements، وتحذف أعمدة stock وstock_qty وlow_stock_threshold من products وproduct_variants، وتحذف إشعارات مرتبطة بالمخزون.
- يوجد اختبار parity يضمن تطابق نسختي PostgreSQL وSupabase، واختبار آخر يؤكد أن dbBootstrap لا يشغّل هذه migrations تلقائياً.
- لم يتم تشغيل هذه الملفات، ولم يتم حذف أي بيانات أو أعمدة أو جداول. يلزم قبل أي تشغيل لاحق إثبات أن الميزات/البيانات غير مطلوبة، وجرد الصفوف المتأثرة، ونسخة احتياطية قابلة للاستعادة واختبار استعادة مستقل، وموافقة صريحة منفصلة.


## حالة المراجعة المنطقية لكل جدول — 34/34

> هذا تصنيف تقدم للمراجعة من الكود والمخططات المتاحة، وليس شهادة مطابقة لبيانات قاعدة الإنتاج. «جزئي» يعني أن مسارات رئيسية فُحصت وبقيت تكاملات/سياسات أو اختبار فعلي.

| # | الجدول | الحالة | ما تم فحصه أو إصلاحه | المتبقي |
|---:|---|---|---|---|
| 1 | `api_rate_limits` | جزئي | HMAC لمفتاح IP، نافذة زمنية، fail-closed عند تعذر قاعدة البيانات | تغطية rate limit لكل endpoints العامة، وفحص التنظيف/الفهرس الفعلي |
| 2 | `users` | مفتوح | منع دمج هويتين عند تعارض الهاتف، واستخدام ID كمفتاح mirror | Firebase ما زال مسار هوية؛ Supabase Auth email OTP غير منفذ، وparity مع Supabase غير مكتمل |
| 3 | `stores` | جزئي | تحديث إعدادات ذري، قفل الطوارئ، منع GET من إنشاء بيانات، إيقاف المتجر دون حذف | تدقيق كل الحقول/قيود tenant، owner identity mapping، واختبار PG حقيقي |
| 4 | `store_admins` | مفتوح | جرد الأعمدة والعلاقات | تحديد هل الجدول legacy أم مستخدم، وتدقيق صلاحياته وعمليات الكتابة |
| 5 | `merchant_accounts` | جزئي | قرارات الإدارة في transaction، ربط المتجر والتنبيهات، إيقاف reverse reconcile، منع phone identity merge | ترحيل OTP بالبريد، إزالة بيانات super-admin الثابتة، جرد email المكرر/المفقود |
| 6 | `two_factor_codes` | جزئي | تخزين hash، expiry، account/challenge binding، attempts، constant-time compare | هذا OTP الحالي مرتبط بالهاتف؛ استبداله بـ Supabase Auth email OTP بعد جرد الحسابات |
| 7 | `system_settings` | مفتوح | فحص وجود التشفير ومفتاح ثابت | تدقيق كل مفاتيح الإعدادات والتدوير والوصول/التدقيق |
| 8 | `admin_alerts` | جزئي | تحديث التنبيهات ضمن transaction قرارات التاجر | تدقيق دورة resolve/read والإشعارات الخارجية |
| 9 | `store_applications` | جزئي | تحقق OTP قبل نقل الطلب إلى pending، وحالة provisioning_failed وإعادة المحاولة | اختبار provisioning جزئي/تكرار/فشل DB فعلي |
| 10 | `audit_logs` | جزئي | توثيق قرارات الإدارة وتغييرات الطلب/المصروفات والإيقاف | لا توجد آلية append-only/ tamper-evidence أو retention/restore مثبتة |
| 11 | `backup_logs` | مفتوح | تسجيل حالة النسخ موجود | لا يوجد restore service كامل، ولا أرشيف نهائي مستقل ببصمة واختبار استعادة |
| 12 | `store_social_links` | جزئي | URL sanitization، whitelist، unique platform، واستبدال ذري مع إعدادات المتجر | اختبار الروابط الفعلية/المتصفحات وتحديد منصات مدعومة نهائياً |
| 13 | `categories` | جزئي | مستوى 1/2، parent active، المنتجات ترتبط بالمجموعة، soft deactivation، تنقل واجهة الزبون هرمي | لا توجد self-FK معلنة في Drizzle؛ يلزم تدقيق parent/store integrity في PG |
| 14 | `product_templates` | جزئي | seed لم يعد يحذف القوالب التاريخية | تدقيق التكرار والمفاتيح ونسخ القوالب والقطاعات |
| 15 | `units` | مفتوح | جرد schema وSET NULL من المنتجات | تدقيق CRUD والتمييز بين وحدات النظام ووحدات التاجر |
| 16 | `products` | جزئي | إلزام المستوى الثاني الفعال، soft deactivation، حماية المتغيرات العامة | تدقيق كل تحديثات الأسعار/المخزون/الصور والـ tenant isolation |
| 17 | `attributes` | مفتوح | جرد schema | تدقيق صلاحيات إدارة القاموس العام ومنع التكرار |
| 18 | `attribute_values` | مفتوح | FK وunique index في المخطط | تدقيق CRUD والتحقق من القيم غير المستخدمة |
| 19 | `category_attributes` | مفتوح | unique category/attribute وFKs | تدقيق صلاحيات الربط ومنع attribute من قطاع غير مناسب |
| 20 | `product_variants` | جزئي | endpoint العام يشترط نشاط المنتج والفئة والأب | تدقيق CRUD والـ JSON attribute validation وتزامن الأسعار |
| 21 | `customers` | جزئي | تطابق الهاتف قبل كشف تتبع الطلب في البوت، وعدم حفظ جلسات الاختبار | totalOrders/totalSpent تُحدّث عند الإنشاء؛ سياسة احتساب المرفوض/المكتمل تحتاج قراراً |
| 22 | `orders` | جزئي | idempotency داخل transaction، قفل حالة، انتقالات متسلسلة، إثبات wallet، منع تسليم wallet غير المدفوع ورفض paid بلا refund | لا يوجد refund/chargeback workflow؛ سياسة الإحصاءات والكوبونات عند الرفض مفتوحة |
| 23 | `order_items` | جزئي | snapshot الاسم/السعر/التكلفة والكمية، وSET NULL لمرجع المنتج/المتغير | اختبار restore مالي ومقارنة snapshots مع الطلبات القديمة |
| 24 | `order_status_history` | جزئي | إدراج التاريخ داخل transaction مع تغيير الحالة | تدقيق عدم وجود update/delete غير مقصود وappend-only على مستوى DB |
| 25 | `expenses` | جزئي | تحقق الاسم/المبلغ/التاريخ، audit عند الإنشاء، منع الحذف النهائي | لا توجد واجهة مصروفات للتاجر ولا مسار قيد تصحيحي/تسوية |
| 26 | `revenues` | جزئي | تسجيل الإيراد عند تسليم الطلب، منع تسليم wallet غير المدفوع | لا يوجد نموذج استرداد/عكس إيراد؛ يلزم سياسة محاسبية |
| 27 | `coupons` | جزئي | إنشاء/تعديل بحدود صارمة، preview، إعادة تحقق داخل transaction، usage atomic، soft deactivation | usage يُستهلك عند إنشاء الطلب ولا يُعاد عند الرفض؛ قرار سياسة عمل |
| 28 | `reviews` | جزئي | التحقق من رقم هاتف العميل في واجهة التقييم | مراجعة تكرار التقييمات ومعدلات الإرسال ومصدر التقييم |
| 29 | `notifications` | جزئي | عزل المتجر وسجل الإشعارات | زر «قراءة الكل» وتمييز المقروء في الواجهة غير مكتملين |
| 30 | `bot_channels` | جزئي | whitelist للقنوات، strict booleans، test-mode gates، فحص Meta response، health readiness | UltraMsg inbound/Meta signature compatibility واختبار credentials الحقيقية |
| 31 | `bot_flows` | مفتوح | تخزين القوالب وتهيئتها عند provisioning | محرك البوت لا يقرأ التدفقات المحفوظة؛ يلزم ربطها أو توثيق أنها غير مدعومة |
| 32 | `favorites` | مفتوح | جرد FKs وunique customer/product | تدقيق endpoints وصلاحيات العميل وحدود store/channel |
| 33 | `global_sectors` | جزئي | جرد القوالب والقطاعات وقراءة القالب أثناء provisioning | تدقيق CRUD وتكرار key والصور والـ JSON validation |
| 34 | `product_ratings` | جزئي | تحقق هاتف العميل، unique order/product، وعدم الاعتماد على معرف يرسله العميل وحده | تدقيق معدل التقييمات ومراجعة اتساق متوسط التقييم مع الصفوف الفعلية |

### ترتيب إغلاق الجداول المتبقية
1. الهوية: `users`, `merchant_accounts`, `two_factor_codes`, `store_admins`.
2. المالية: `orders`, `order_items`, `order_status_history`, `revenues`, `expenses`, `coupons`.
3. الكتالوج: `categories`, `products`, `product_variants`, `attributes`, `attribute_values`, `category_attributes`, `units`, `product_templates`.
4. البوت والتواصل: `bot_channels`, `bot_flows`, `notifications`, `store_social_links`.
5. الإدارة والنسخ: `audit_logs`, `backup_logs`, `admin_alerts`, `system_settings`, `api_rate_limits`.
6. بقية العملاء والتقييمات والمفضلة والقطاعات: `customers`, `reviews`, `product_ratings`, `favorites`, `global_sectors`.

