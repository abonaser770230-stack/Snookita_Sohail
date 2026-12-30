-- READ-ONLY tenant integrity audit for Wasel / Snookita.
-- Run manually against a database snapshot or with a read-only DB account.
-- This file contains SELECT statements only. It does not repair or mutate data.
WITH RECURSIVE category_walk AS (
  SELECT
    c.id AS start_id,
    c.store_id,
    c.id AS current_id,
    c.parent_id,
    ARRAY[c.id]::INTEGER[] AS visited_ids,
    FALSE AS cycle_found
  FROM public.categories c
  UNION ALL
  SELECT
    walk.start_id,
    walk.store_id,
    parent.id AS current_id,
    parent.parent_id,
    walk.visited_ids || parent.id,
    parent.id = ANY(walk.visited_ids) AS cycle_found
  FROM category_walk walk
  INNER JOIN public.categories parent
    ON parent.id = walk.parent_id
   AND parent.store_id = walk.store_id
  WHERE walk.parent_id IS NOT NULL
    AND NOT walk.cycle_found
)
SELECT 'category_parent_missing' AS issue, c.id AS record_id,
       c.store_id AS record_store_id, c.parent_id AS related_id,
       NULL::INTEGER AS related_store_id
FROM public.categories c
LEFT JOIN public.categories p ON p.id = c.parent_id
WHERE c.parent_id IS NOT NULL AND p.id IS NULL
UNION ALL
SELECT 'category_parent_cross_store', c.id, c.store_id, c.parent_id, p.store_id
FROM public.categories c JOIN public.categories p ON p.id = c.parent_id
WHERE c.store_id <> p.store_id
UNION ALL
SELECT 'category_parent_cycle', walk.start_id, walk.store_id,
       walk.current_id, walk.store_id
FROM category_walk walk
WHERE walk.cycle_found
UNION ALL
SELECT 'product_category_missing', p.id, p.store_id, p.category_id, NULL::INTEGER
FROM public.products p
LEFT JOIN public.categories c ON c.id = p.category_id
WHERE c.id IS NULL
UNION ALL
SELECT 'product_category_cross_store', p.id, p.store_id, p.category_id, c.store_id
FROM public.products p JOIN public.categories c ON c.id = p.category_id
WHERE p.store_id <> c.store_id
UNION ALL
SELECT 'variant_product_missing', v.id, v.store_id, v.product_id, NULL::INTEGER
FROM public.product_variants v
LEFT JOIN public.products p ON p.id = v.product_id
WHERE p.id IS NULL
UNION ALL
SELECT 'variant_product_cross_store', v.id, v.store_id, v.product_id, p.store_id
FROM public.product_variants v JOIN public.products p ON p.id = v.product_id
WHERE v.store_id <> p.store_id
UNION ALL
SELECT 'order_customer_cross_store', o.id, o.store_id, o.customer_id, c.store_id
FROM public.orders o JOIN public.customers c ON c.id = o.customer_id
WHERE o.customer_id IS NOT NULL AND o.store_id <> c.store_id
UNION ALL
SELECT 'order_item_product_cross_store', oi.id, o.store_id, oi.product_id, p.store_id
FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id JOIN public.products p ON p.id = oi.product_id
WHERE oi.product_id IS NOT NULL AND o.store_id <> p.store_id
UNION ALL
SELECT 'order_item_variant_cross_store', oi.id, o.store_id, oi.variant_id, v.store_id
FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id JOIN public.product_variants v ON v.id = oi.variant_id
WHERE oi.variant_id IS NOT NULL AND o.store_id <> v.store_id
UNION ALL
SELECT 'revenue_order_cross_store', r.id, r.store_id, r.order_id, o.store_id
FROM public.revenues r JOIN public.orders o ON o.id = r.order_id
WHERE r.order_id IS NOT NULL AND r.store_id <> o.store_id
ORDER BY issue, record_id;
