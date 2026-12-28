import crypto from 'node:crypto';
import { and, asc, count, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  botChannels,
  botFlows,
  categories,
  globalSectors,
  merchantAccounts,
  productTemplates,
  products,
  stores,
} from '../db/schema.ts';
import {
  getCategoriesForStoreType,
  getTemplatesForStoreType,
  YEMEN_PRODUCT_TEMPLATES,
} from '../shared/catalogData.ts';
import { getSectorTemplate } from '../shared/catalogTemplates3Level.ts';
import { DEFAULT_BOT_SETTINGS } from '../shared/botConfig.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error('Seed failed:', err);
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  // ONLY sync productTemplates catalog — NEVER insert hardcoded demo stores!
  const existing = await db.select().from(productTemplates);
  const canonicalByKey = new Map(
    YEMEN_PRODUCT_TEMPLATES.map((t) => [`${t.storeType}:${t.categoryKey}:${t.name}`, t]),
  );
  const existingKeys = new Set(
    existing.map((t) => `${t.storeType}:${t.categoryKey}:${t.name}`),
  );

  // Remove obsolete template rows (e.g. clothing_acc removed from clothing)
  for (const row of existing) {
    const key = `${row.storeType}:${row.categoryKey}:${row.name}`;
    const canonical = canonicalByKey.get(key);
    if (!canonical) {
      // Keep historical template rows; obsolete defaults must never delete merchant-linked history.
      continue;
    }
    if (
      row.imageUrl !== canonical.imageUrl ||
      row.categoryName !== canonical.categoryName ||
      String(row.defaultPrice) !== '0'
    ) {
      await db
        .update(productTemplates)
        .set({
          categoryName: canonical.categoryName,
          categoryEmoji: canonical.categoryEmoji,
          colorHex: canonical.colorHex,
          bgHex: canonical.bgHex,
          unit: canonical.unit,
          defaultPrice: '0',
          defaultCost: '0',
          description: canonical.description,
          imageUrl: canonical.imageUrl || '',
        })
        .where(eq(productTemplates.id, row.id));
    }
  }

  const missing = YEMEN_PRODUCT_TEMPLATES.filter(
    (t) => !existingKeys.has(`${t.storeType}:${t.categoryKey}:${t.name}`),
  );

  if (missing.length > 0) {
    await db.insert(productTemplates).values(
      missing.map((t) => ({
        storeType: t.storeType,
        categoryKey: t.categoryKey,
        categoryName: t.categoryName,
        categoryEmoji: t.categoryEmoji,
        colorHex: t.colorHex,
        bgHex: t.bgHex,
        name: t.name,
        emoji: t.emoji,
        unit: t.unit,
        defaultPrice: '0',
        defaultCost: '0',
        description: t.description,
        imageUrl: t.imageUrl || '',
      })),
    );
  }
}

async function generateNextStoreCodeWithTx(tx: any): Promise<string> {
  // Serialize sequence initialization and keep generated codes unique across app instances.
  await tx.execute(sql`SELECT pg_advisory_xact_lock(741852968)`);
  const sequenceState = await tx.execute(sql`SELECT last_value, is_called FROM public.store_code_seq`);
  const state = sequenceState.rows[0] as { last_value?: number | string; is_called?: boolean } | undefined;
  const maxResult = await tx.execute(sql`
    SELECT COALESCE(MAX(SUBSTRING(store_code FROM 5)::BIGINT), 0) AS max_num
    FROM public.stores
    WHERE store_code ~ '^STR-[0-9]+$'
  `);
  const maxNum = Number((maxResult.rows[0] as { max_num?: number | string } | undefined)?.max_num || 0);
  const lastValue = Number(state?.last_value || 0);
  if (!state?.is_called || lastValue < maxNum) {
    await tx.execute(sql`SELECT setval('public.store_code_seq', ${maxNum + 1}, false)`);
  }
  const nextResult = await tx.execute(sql`SELECT nextval('public.store_code_seq') AS next`);
  const next = Number((nextResult.rows[0] as { next?: number | string } | undefined)?.next);
  if (!Number.isSafeInteger(next) || next <= 0) throw new Error('تعذر توليد رمز متجر آمن');
  return `STR-${String(next).padStart(3, '0')}`;
}

export async function generateNextStoreCode(tx?: any): Promise<string> {
  if (tx) return generateNextStoreCodeWithTx(tx);
  return db.transaction((transaction) => generateNextStoreCodeWithTx(transaction));
}

// Template application is append-only; replacing catalog rows can orphan history.
export async function applySectorTemplate3Level(
  storeId: number,
  sectorKey: string,
  executor: Pick<typeof db, 'select' | 'insert'> = db,
): Promise<{ sectionsAdded: number; groupsAdded: number; itemsAdded: number }> {
  const tpl = getSectorTemplate(sectorKey);
  if (!tpl) {
    throw new Error('القطاع المختار غير متوفر');
  }


  const existingCats = await executor
    .select()
    .from(categories)
    .where(eq(categories.storeId, storeId));
  const existingProds = await executor
    .select({ categoryId: products.categoryId, name: products.name })
    .from(products)
    .where(eq(products.storeId, storeId));

  const l1ByName = new Map<string, number>();
  const l2ByKey = new Map<string, number>();
  let maxSort = 0;
  for (const c of existingCats) {
    if (c.sortOrder > maxSort) maxSort = c.sortOrder;
    const normName = c.name.trim().toLowerCase();
    if (!c.parentId && Number(c.level || 1) === 1) {
      l1ByName.set(normName, c.id);
    } else if (c.parentId) {
      l2ByKey.set(`${c.parentId}:${normName}`, c.id);
    }
  }

  const existingProdKeys = new Set(
    existingProds.map((p) => `${p.categoryId}:${p.name.trim().toLowerCase()}`),
  );

  let sectionsAdded = 0;
  let groupsAdded = 0;
  let itemsAdded = 0;

  for (const section of tpl.sections) {
    const secKey = section.name.trim().toLowerCase();
    let l1Id = l1ByName.get(secKey);
    if (!l1Id) {
      maxSort += 1;
      const [insertedL1] = await executor
        .insert(categories)
        .values({
          storeId,
          parentId: null,
          level: 1,
          name: section.name,
          emoji: section.emoji,
          colorHex: '#075E54',
          bgHex: '#F0F2F5',
          imageUrl: section.imageUrl || '',
          sortOrder: maxSort,
          isActive: true,
        })
        .returning();
      l1Id = insertedL1.id;
      l1ByName.set(secKey, l1Id);
      sectionsAdded += 1;
    }

    for (const group of section.groups) {
      const grpKey = `${l1Id}:${group.name.trim().toLowerCase()}`;
      let l2Id = l2ByKey.get(grpKey);
      if (!l2Id) {
        maxSort += 1;
        const [insertedL2] = await executor
          .insert(categories)
          .values({
            storeId,
            parentId: l1Id,
            level: 2,
            name: group.name,
            emoji: group.emoji,
            colorHex: '#075E54',
            bgHex: '#F0F2F5',
            imageUrl: group.imageUrl || section.imageUrl || '',
            sortOrder: maxSort,
            isActive: true,
          })
          .returning();
        l2Id = insertedL2.id;
        l2ByKey.set(grpKey, l2Id);
        groupsAdded += 1;
      }

      const toInsert = group.items.filter(
        (it) => !existingProdKeys.has(`${l2Id}:${it.name.trim().toLowerCase()}`),
      );
      if (toInsert.length > 0) {
        await executor.insert(products).values(
          toInsert.map((it) => ({
            storeId,
            categoryId: l2Id,
            templateId: null,
            name: it.name,
            emoji: it.emoji,
            description: it.description || `${it.unit} — أضف السعر لاحقاً`,
            price: null, // بدون سعر — التاجر يضيف السعر بعدين
            oldPrice: null,
            costPrice: '0',
            imageUrl: group.imageUrl || section.imageUrl || '',
            thumbUrl: group.imageUrl || section.imageUrl || '',
            isFeatured: false,
            isActive: true,
          })),
        );
        for (const it of toInsert) {
          existingProdKeys.add(`${l2Id}:${it.name.trim().toLowerCase()}`);
        }
        itemsAdded += toInsert.length;
      }
    }
  }

  return { sectionsAdded, groupsAdded, itemsAdded };
}

export async function provisionStoreByType(
  storeId: number,
  storeType: string,
  options: { resumePartial?: boolean } = {},
): Promise<void> {
  if (!Number.isSafeInteger(storeId) || storeId <= 0) {
    throw new Error('معرّف المتجر غير صالح لتجهيز القالب');
  }

  await db.transaction(async (tx) => {
    // Serialize initial setup and retries for this store across server replicas.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(741852966, ${storeId})`);

    const [store] = await tx.select({ id: stores.id }).from(stores)
      .where(eq(stores.id, storeId)).limit(1);
    if (!store) throw new Error('المتجر غير موجود؛ تعذر تجهيز القالب');

    const existingCats = await tx.select({ id: categories.id }).from(categories)
      .where(eq(categories.storeId, storeId)).limit(1);
    if (existingCats.length > 0 && !options.resumePartial) return;

    type ProvisionItem = {
      name: string;
      emoji: string;
      description: string;
      imageUrl: string;
      templateId: number | null;
    };
    type ProvisionCategory = {
      name: string;
      emoji: string;
      imageUrl: string;
      items: ProvisionItem[];
    };

    const [overrideSector] = await tx.select().from(globalSectors)
      .where(eq(globalSectors.key, storeType)).limit(1);
    const provisionCategories: ProvisionCategory[] = [];

    if (overrideSector && Array.isArray(overrideSector.categoriesJson) && overrideSector.categoriesJson.length > 0) {
      const rawCats = overrideSector.categoriesJson as Array<Record<string, unknown>>;
      for (const rawCat of rawCats) {
        if (rawCat.isActive === false) continue;
        const name = String(rawCat.name || '').trim();
        if (!name) continue;
        const emoji = String(rawCat.emoji || overrideSector.emoji || '📦').trim() || '📦';
        const imageUrl = String(rawCat.imageUrl || overrideSector.imageUrl || '').trim();
        const rawItems = Array.isArray(rawCat.items) ? rawCat.items : [];
        const items: ProvisionItem[] = rawItems.reduce<ProvisionItem[]>((acc, rawItem) => {
          if (typeof rawItem === 'string') {
            const itemName = rawItem.trim();
            if (itemName) acc.push({
              name: itemName,
              emoji,
              description: `${itemName} — يحدد التاجر السعر لاحقاً`,
              imageUrl,
              templateId: null,
            });
            return acc;
          }
          const item = (rawItem || {}) as Record<string, unknown>;
          if (item.isActive === false) return acc;
          const itemName = String(item.name || '').trim();
          if (!itemName) return acc;
          acc.push({
            name: itemName,
            emoji: String(item.emoji || emoji).trim() || emoji,
            description: String(item.description || `${itemName} — يحدد التاجر السعر لاحقاً`).trim(),
            imageUrl: String(item.imageUrl || imageUrl || '').trim(),
            templateId: null,
          });
          return acc;
        }, []);
        provisionCategories.push({ name, emoji, imageUrl, items });
      }
    } else {
      const builtinCats = getCategoriesForStoreType(storeType);
      const templates = getTemplatesForStoreType(storeType);
      const dbTemplates = await tx.select().from(productTemplates)
        .where(eq(productTemplates.storeType, storeType));
      const templateIdByKey = new Map<string, number>();
      for (const template of dbTemplates) {
        templateIdByKey.set(`${template.categoryKey}:${template.name}`, template.id);
      }
      for (const cat of builtinCats) {
        const items = templates.filter((item) => item.categoryKey === cat.key).map((item) => ({
          name: item.name,
          emoji: item.emoji,
          description: item.description,
          imageUrl: item.imageUrl || cat.imageUrl,
          templateId: templateIdByKey.get(`${item.categoryKey}:${item.name}`) ?? null,
        }));
        provisionCategories.push({
          name: cat.name,
          emoji: cat.emoji,
          imageUrl: cat.imageUrl,
          items,
        });
      }
    }

    // Reconcile missing default categories/products only. Existing merchant-edited rows are preserved.
    for (let index = 0; index < provisionCategories.length; index++) {
      const cat = provisionCategories[index];
      let [category] = await tx.select().from(categories).where(and(
        eq(categories.storeId, storeId),
        eq(categories.level, 1),
        isNull(categories.parentId),
        eq(categories.name, cat.name),
      )).limit(1);

      if (!category) {
        const [inserted] = await tx.insert(categories).values({
          storeId,
          parentId: null,
          level: 1,
          name: cat.name,
          emoji: cat.emoji,
          colorHex: '#075E54',
          bgHex: '#F0F2F5',
          imageUrl: cat.imageUrl,
          sortOrder: index + 1,
          isActive: true,
        }).returning();
        if (!inserted) throw new Error(`تعذر إنشاء القسم ${cat.name}`);
        category = inserted;
      }

      const existingProducts = await tx.select({ name: products.name }).from(products)
        .where(and(eq(products.storeId, storeId), eq(products.categoryId, category.id)));
      const existingNames = new Set(existingProducts.map((item) => item.name.trim().toLocaleLowerCase()));
      const missingItems = cat.items.filter((item) => !existingNames.has(item.name.trim().toLocaleLowerCase()));
      if (missingItems.length > 0) {
        await tx.insert(products).values(missingItems.map((item) => ({
          storeId,
          categoryId: category.id,
          templateId: item.templateId,
          name: item.name,
          emoji: item.emoji,
          description: item.description,
          price: null,
          oldPrice: null,
          costPrice: '0',
          imageUrl: item.imageUrl,
          thumbUrl: item.imageUrl,
          isFeatured: false,
          isActive: true,
        })));
      }
    }

    const requiredChannels = ['whatsapp', 'instagram', 'messenger'] as const;
    const existingChannels = await tx.select({ channel: botChannels.channel }).from(botChannels)
      .where(eq(botChannels.storeId, storeId));
    const channelSet = new Set(existingChannels.map((row) => row.channel));
    const missingChannels = requiredChannels.filter((channel) => !channelSet.has(channel));
    if (missingChannels.length > 0) {
      await tx.insert(botChannels).values(missingChannels.map((channel) => ({
        storeId,
        channel,
        webhookVerifyToken: `SH-${crypto.randomBytes(32).toString('hex').toUpperCase()}`,
        isActive: true,
        isBotOn: true,
        testMode: true,
      })));
    }

    const existingFlows = await tx.select({ step: botFlows.step }).from(botFlows)
      .where(eq(botFlows.storeId, storeId));
    const flowSet = new Set(existingFlows.map((row) => row.step));
    const missingFlows = Object.entries(DEFAULT_BOT_SETTINGS)
      .filter(([step]) => !flowSet.has(step))
      .map(([step, messageTemplateAr]) => ({
        storeId,
        step,
        messageTemplateAr,
        buttonsJson: [],
      }));
    if (missingFlows.length > 0) await tx.insert(botFlows).values(missingFlows);
  });
}

export async function generateNextOrderNumber(): Promise<string> {
  const res = await db.execute(sql`SELECT COALESCE(MAX(id), 0) + 1001 AS next_num FROM orders`);
  const nextNum = Number((res.rows[0] as { next_num?: string | number })?.next_num || 1001);
  return `WS-${nextNum}`;
}

export async function verifyStoreHasProducts(storeId: number): Promise<boolean> {
  const [{ value }] = await db
    .select({ value: count() })
    .from(products)
    .where(and(eq(products.storeId, storeId), eq(products.isActive, true)));
  return Number(value) > 0;
}

let demoTrackBurgerPromise: Promise<typeof stores.$inferSelect | null> | null = null;

export async function ensureDemoTrackBurgerStore(): Promise<typeof stores.$inferSelect | null> {
  if (demoTrackBurgerPromise) return demoTrackBurgerPromise;

  demoTrackBurgerPromise = (async () => {
    const existingList = await db
      .select()
      .from(stores)
      .where(or(eq(stores.storeCode, 'STR-001'), eq(stores.name, 'تراك برجر')))
      .orderBy(asc(stores.id))
      .limit(1);

    let store = existingList[0] || null;
    const demoPhone = String(process.env['DEMO_STORE_OWNER_PHONE'] || '').trim();
    if (!store && !demoPhone) {
      console.info('Demo store seed skipped: DEMO_STORE_OWNER_PHONE is not configured.');
      return null;
    }
    const restaurantCover =
      getCategoriesForStoreType('restaurant')[0]?.imageUrl || '';

    if (!store) {
      const storeCode = await generateNextStoreCode();
      const slug = storeCode.toLowerCase();
      const [inserted] = await db
        .insert(stores)
        .values({
          storeCode,
          slug,
          storeType: 'restaurant',
          name: 'تراك برجر',
          description: 'متجر تراك برجر — برجر طازج وشاورما',
          logoUrl: '',
          coverUrl: restaurantCover,
          ownerPhone: demoPhone,
          phone: demoPhone,
          whatsapp: demoPhone,
          notifyWhatsappPhone: demoPhone,
          notifySmsPhone: demoPhone,
          deliveryFee: '0',
          minOrder: '0',
          deliveryTimeText: '30 دقيقة',
          isOpen: true,
          emergencyLocked: false,
          status: 'active',
          testMode: true,
        })
        .returning();
      store = inserted;
    } else if (store.status !== 'active' || store.emergencyLocked) {
      const [updated] = await db
        .update(stores)
        .set({ status: 'active', emergencyLocked: false, isOpen: true })
        .where(eq(stores.id, store.id))
        .returning();
      store = updated || store;
    }

    // Ensure merchant owner "سهيل" exists for this store
    const existingOwner = await db
      .select()
      .from(merchantAccounts)
      .where(and(eq(merchantAccounts.storeId, store.id), eq(merchantAccounts.role, 'owner')))
      .limit(1);

    if (existingOwner.length === 0 && demoPhone) {
      await db
        .insert(merchantAccounts)
        .values({
          storeId: store.id,
          role: 'owner',
          approvalStatus: 'approved',
          name: 'سهيل',
          phone: demoPhone,
          email: '',
          username: store.storeCode,
          passwordHash: '',
          mustChangePassword: false,
          twoFactorEnabled: true,
          isActive: true,
        })
        .onConflictDoNothing();
    }

    // Ensure category "برجر" exists
    const existingCats = await db
      .select()
      .from(categories)
      .where(and(eq(categories.storeId, store.id), eq(categories.name, 'برجر')))
      .limit(1);

    let burgerCat = existingCats[0] || null;
    if (!burgerCat) {
      const [insertedCat] = await db
        .insert(categories)
        .values({
          storeId: store.id,
          parentId: null,
          level: 1,
          name: 'برجر',
          emoji: '🍔',
          colorHex: '#075E54',
          bgHex: '#F0F2F5',
          imageUrl: restaurantCover,
          sortOrder: 1,
          isActive: true,
        })
        .returning();
      burgerCat = insertedCat;
    }

    // Ensure products "تراك برجر" (2000) and "شاورما" (850) exist
    const existingProds = await db
      .select()
      .from(products)
      .where(eq(products.storeId, store.id))
      .orderBy(desc(products.id));

    const hasTrackBurger = existingProds.some((p) => p.name.trim() === 'تراك برجر');
    const hasShawarma = existingProds.some((p) => p.name.trim() === 'شاورما');

    if (!hasTrackBurger) {
      await db.insert(products).values({
        storeId: store.id,
        categoryId: burgerCat.id,
        templateId: null,
        name: 'تراك برجر',
        emoji: '🍔',
        description: 'برجر تراك المميز طازج وساخن',
        price: '2000',
        oldPrice: null,
        costPrice: '0',
        imageUrl: restaurantCover,
        thumbUrl: restaurantCover,
        isFeatured: true,
        isActive: true,
      });
    }

    if (!hasShawarma) {
      await db.insert(products).values({
        storeId: store.id,
        categoryId: burgerCat.id,
        templateId: null,
        name: 'شاورما',
        emoji: '🌯',
        description: 'شاورما طازجة بتتبيلة خاصة',
        price: '850',
        oldPrice: null,
        costPrice: '0',
        imageUrl: restaurantCover,
        thumbUrl: restaurantCover,
        isFeatured: false,
        isActive: true,
      });
    }

    // Ensure bot channels & flows exist for WhatsApp ordering/bot
    await db
      .insert(botChannels)
      .values([
        {
          storeId: store.id,
          channel: 'whatsapp',
          webhookVerifyToken: `SH-${crypto.randomBytes(32).toString('hex').toUpperCase()}`,
          isActive: true,
          isBotOn: true,
          testMode: true,
        },
        {
          storeId: store.id,
          channel: 'instagram',
          webhookVerifyToken: `SH-${crypto.randomBytes(32).toString('hex').toUpperCase()}`,
          isActive: true,
          isBotOn: true,
          testMode: true,
        },
        {
          storeId: store.id,
          channel: 'messenger',
          webhookVerifyToken: `SH-${crypto.randomBytes(32).toString('hex').toUpperCase()}`,
          isActive: true,
          isBotOn: true,
          testMode: true,
        },
      ])
      .onConflictDoNothing();

    const flowEntries = Object.entries(DEFAULT_BOT_SETTINGS);
    await db
      .insert(botFlows)
      .values(
        flowEntries.map(([step, messageTemplateAr]) => ({
          storeId: store.id,
          step,
          messageTemplateAr,
          buttonsJson: [],
        })),
      )
      .onConflictDoNothing();

    return store;
  })().catch((err) => {
    demoTrackBurgerPromise = null;
    console.warn('Demo Track Burger seed warning:', (err as Error)?.message || err);
    return null;
  });

  return demoTrackBurgerPromise;
}
