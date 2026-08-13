-- migrations/004_pos_and_kyc.sql
-- Phase 4: Seller KYC Onboarding + Point of Sale (POS) System
-- Run after 003_phase3_maturity.sql

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Extend seller_profiles for onboarding flow
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE seller_profiles
  -- onboarding_status is the new gating source of truth for selling permissions.
  -- kyc_status is kept for backward compat with adminModel.getPlatformOverview().
  ADD COLUMN onboarding_status ENUM('profile_incomplete','kyc_pending','kyc_verified','kyc_rejected')
    NOT NULL DEFAULT 'profile_incomplete'
    AFTER kyc_status,

  -- Reason written by admin when rejecting; shown to seller on dashboard so
  -- they know what to fix before resubmitting.
  ADD COLUMN kyc_rejection_reason VARCHAR(500) NULL
    AFTER onboarding_status,

  -- Profile fields sellers fill in during step 1 of onboarding.
  ADD COLUMN business_address VARCHAR(255) NULL,
  ADD COLUMN business_description TEXT NULL;

-- Existing sellers who were already kyc_status='verified' should be promoted
-- so they don't lose access on upgrade. Adjust as needed for your seed data.
UPDATE seller_profiles
  SET onboarding_status = 'kyc_verified'
  WHERE kyc_status = 'verified';

UPDATE seller_profiles
  SET onboarding_status = 'kyc_rejected'
  WHERE kyc_status = 'rejected';

UPDATE seller_profiles
  SET onboarding_status = 'kyc_pending'
  WHERE kyc_status = 'pending' AND kyc_doc_url IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. POS transactions header
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS pos_transactions (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  transaction_number VARCHAR(50)     NOT NULL UNIQUE,
  seller_id          INT             NOT NULL,
  subtotal           DECIMAL(10,2)   NOT NULL,
  discount           DECIMAL(10,2)   NOT NULL DEFAULT 0.00,
  tax                DECIMAL(10,2)   NOT NULL DEFAULT 0.00,
  total              DECIMAL(10,2)   NOT NULL,
  payment_method     ENUM('cash','card') NOT NULL DEFAULT 'cash',
  status             ENUM('completed','refunded','partially_refunded','voided')
                       NOT NULL DEFAULT 'completed',
  created_at         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. POS transaction line items
--    variant_id links to product_variants — same table orderModel.js decrements,
--    so online and in-store checkouts share one inventory truth.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS pos_transaction_items (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  transaction_id   INT           NOT NULL,
  variant_id       INT           NOT NULL,
  unit_price       DECIMAL(10,2) NOT NULL,
  qty              INT           NOT NULL,
  subtotal         DECIMAL(10,2) NOT NULL,
  refunded_qty     INT           NOT NULL DEFAULT 0,
  FOREIGN KEY (transaction_id) REFERENCES pos_transactions(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id)     REFERENCES product_variants(id) ON DELETE RESTRICT
) ENGINE=InnoDB;
