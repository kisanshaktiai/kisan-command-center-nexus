ALTER TABLE public.master_products
  DROP CONSTRAINT IF EXISTS master_products_product_type_check;

ALTER TABLE public.master_products
  ADD CONSTRAINT master_products_product_type_check CHECK (
    product_type = ANY (ARRAY[
      'fertilizer', 'pesticide', 'insecticide', 'acaricide', 'fungicide',
      'bactericide', 'herbicide', 'nematicide', 'rodenticide', 'pgr',
      'biopesticide', 'seed_treatment', 'adjuvant', 'biostimulant',
      'biofertilizer', 'soil_conditioner', 'seed', 'equipment', 'other'
    ]::text[])
  );