# Wave 2, batch 5: UPL insecticides (written live 2026-12-08)

- **Live write:** done. 11 UPL insecticides were inserted into `master_products` as `pending_approval` with `ai_recommendable = false`, plus 11 product-page sources in `knowledge_sources`. The live check returned all 11 rows.
- **Method:** each product's crops come from UPL India's own product data (the JSON endpoint behind upl-ltd.com/in). Every dose, water volume, waiting period and pest name comes from CIB&RC "Major Uses of Pesticides (Insecticides) upto 31.03.2026".
- **Arithmetic check:** run on every row. UPL's per-acre doses agree with CIB&RC's per-hectare doses except Arystaprid: 100 g/acre is about 247 g/ha, against 50-100 g/ha registered. That difference is stored in `manufacturer_dose_conflicts`.
- **Regulatory notes:** Lancergold carries acephate's 'restricted' note. Apache and Reinster carry fipronil's watch-list note, Lancergold imidacloprid's, and Arystaprid acetamiprid's.
- **Builder fix:** a per-acre dose written in kg (or L) is now converted before it is compared with a per-hectare dose in g (or ml). Before this, Kevuka, Reinster and Zevigo were falsely flagged. Batch 1 output is unchanged.

## Held (3)
- **Argyle:** the page gives one 25% for the mix; CIB&RC registers Acetamiprid 25% + Bifenthrin 25% WG.
- **Floramite:** Bifenazate 24% SC is not registered (CIB&RC has 22.60% SC and 50% WP).
- **Sorter:** Acephate 45% + Cypermethrin 5% WDG is not in the CIB&RC list.

## Not yet fetched
UPL's product endpoint started answering 500 after about 60 requests, so these were not read: Viraat, Kaardon 4G, Novacarb, Uniron 1, Atabron, Cimax, Shenzi, Drona, Metapro, Shenzi GR, Mastamite, Ustaad, Unipro SC, Renova, Disect, Spolit and Imidagold, plus all seed-treatment, bio-solution, adjuvant and nutrition products. Taigen and Saafilizer GR return 404 (their pages are no longer published).

## Images
Not linked yet. UPL's pack photos are 3-8 MB PNGs: 5 uploaded, 3 are over the 5 MB bucket limit, and Larviron's file is a JPEG named .png.

## Fungicides and herbicides
The fungicide and herbicide data for 41 products are saved, and the CIB&RC fungicide and herbicide lists (31.03.2026) have been downloaded. They are the next batches.
