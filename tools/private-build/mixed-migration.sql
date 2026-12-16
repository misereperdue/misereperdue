-- Apply once to an isolated preview PRIVATE_BETA database before enabling
-- MP_PRIVATE_MIXED_PREVIEW. Old encrypted records have no trusted timestamp.
ALTER TABLE frames ADD COLUMN sent_at INTEGER;
