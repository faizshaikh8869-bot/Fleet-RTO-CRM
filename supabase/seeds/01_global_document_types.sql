-- =============================================================================
-- Seed Global Document Types
-- =============================================================================
-- Run this as the owner role (not app_api) since RLS is forced on document_types

BEGIN;

-- Insert global document types (tenant_id = NULL)
INSERT INTO document_types (tenant_id, code, name, default_validity_months) VALUES
  (NULL, 'insurance', 'Insurance', 12),
  (NULL, 'puc', 'PUC Certificate', 6),
  (NULL, 'fitness', 'Fitness Certificate', 12),
  (NULL, 'permit', 'Permit', 60),
  (NULL, 'road_tax', 'Road Tax', 36)
ON CONFLICT (code) WHERE tenant_id IS NULL DO NOTHING;

COMMIT;