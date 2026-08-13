-- Migration 003: Phase 3 Marketplace Maturity Schema
USE local_finds;

-- 16. Flash Sales & Drops
CREATE TABLE IF NOT EXISTS flash_sales (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  title     VARCHAR(150) NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at   DATETIME NOT NULL,
  status    ENUM('upcoming', 'active', 'ended') NOT NULL DEFAULT 'upcoming'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS flash_sale_items (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  flash_sale_id  INT NOT NULL,
  variant_id     INT NOT NULL,
  sale_price     DECIMAL(10,2) NOT NULL,
  allocated_qty  INT NOT NULL,
  sold_qty       INT NOT NULL DEFAULT 0,
  user_max_limit INT NOT NULL DEFAULT 2,
  FOREIGN KEY (flash_sale_id) REFERENCES flash_sales(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 17. Buyer-Seller Chat Messages
CREATE TABLE IF NOT EXISTS chat_messages (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  sender_id   INT NOT NULL,
  receiver_id INT NOT NULL,
  order_id    INT NULL,
  message     TEXT NOT NULL,
  read_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 18. Seller Payout Ledger
CREATE TABLE IF NOT EXISTS seller_payouts (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  seller_id    INT NOT NULL,
  amount       DECIMAL(10,2) NOT NULL,
  status       ENUM('pending', 'processing', 'paid', 'failed') NOT NULL DEFAULT 'pending',
  payout_ref   VARCHAR(128) NULL,
  period_start DATETIME NOT NULL,
  period_end   DATETIME NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 19. Loyalty Points & Referrals
CREATE TABLE IF NOT EXISTS loyalty_points (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  user_id       INT NOT NULL,
  points        INT NOT NULL DEFAULT 0,
  referral_code VARCHAR(20) NOT NULL UNIQUE,
  referred_by   INT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
