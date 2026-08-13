-- Migration 002: Phase 2 Discovery & Retention Schema
USE local_finds;

-- 11. Wishlists
CREATE TABLE IF NOT EXISTS wishlists (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  variant_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_variant (user_id, variant_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 12. Reviews & Ratings
CREATE TABLE IF NOT EXISTS reviews (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  order_item_id INT NOT NULL UNIQUE,
  user_id       INT NOT NULL,
  product_id    INT NOT NULL,
  rating        TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body          TEXT NULL,
  media_urls    JSON NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 13. Promo Codes / Vouchers
CREATE TABLE IF NOT EXISTS promo_codes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(40) NOT NULL UNIQUE,
  type        ENUM('fixed', 'percentage', 'free_shipping') NOT NULL,
  value       DECIMAL(10,2) NOT NULL,
  min_spend   DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  starts_at   DATETIME NOT NULL,
  ends_at     DATETIME NOT NULL,
  usage_limit INT NULL,
  used_count  INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- 14. Cart Trend Events (Feeds the real-time "Trending in Carts" panel)
CREATE TABLE IF NOT EXISTS cart_trend_events (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  variant_id INT NOT NULL,
  event_type ENUM('add', 'remove', 'checkout') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_created_variant (created_at, variant_id),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 15. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  type       ENUM('order_status', 'price_drop', 'restock', 'promo') NOT NULL,
  payload    JSON NOT NULL,
  read_at    DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
