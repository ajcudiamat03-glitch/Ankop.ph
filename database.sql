-- Palit.ph — Complete Shein-Style Marketplace Schema & Seeds (Phases 1, 2, 3)
-- Import via: mysql -u root -p < database.sql

CREATE DATABASE IF NOT EXISTS local_finds
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE local_finds;

-- 1. Users Table (buyer, seller, admin)
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  role          ENUM('buyer', 'seller', 'admin') NOT NULL DEFAULT 'buyer',
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL UNIQUE,
  phone         VARCHAR(30) NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Seller Profiles
CREATE TABLE IF NOT EXISTS seller_profiles (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NOT NULL UNIQUE,
  store_name     VARCHAR(120) NOT NULL UNIQUE,
  store_slug     VARCHAR(120) NOT NULL UNIQUE,
  logo_url       VARCHAR(500) NULL,
  banner_url     VARCHAR(500) NULL,
  kyc_status     ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
  kyc_doc_url    VARCHAR(500) NULL,
  payout_account JSON NULL,
  rating         DECIMAL(2,1) NOT NULL DEFAULT 5.0,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Addresses
CREATE TABLE IF NOT EXISTS addresses (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  recipient   VARCHAR(120) NOT NULL,
  phone       VARCHAR(30) NOT NULL,
  line1       VARCHAR(255) NOT NULL,
  city        VARCHAR(100) NOT NULL,
  province    VARCHAR(100) NOT NULL,
  postal_code VARCHAR(20) NOT NULL,
  is_default  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Categories (Hierarchical category tree)
CREATE TABLE IF NOT EXISTS categories (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  parent_id  INT NULL,
  name       VARCHAR(100) NOT NULL,
  slug       VARCHAR(100) NOT NULL UNIQUE,
  icon_emoji VARCHAR(10) NULL,
  FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 5. Products
CREATE TABLE IF NOT EXISTS products (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  seller_id      INT NOT NULL,
  category_id    INT NOT NULL,
  title          VARCHAR(200) NOT NULL,
  description    TEXT NULL,
  base_price     DECIMAL(10,2) NOT NULL,
  original_price DECIMAL(10,2) NULL,
  status         ENUM('draft', 'active', 'archived') NOT NULL DEFAULT 'active',
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. Product Variants
CREATE TABLE IF NOT EXISTS product_variants (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  sku        VARCHAR(80) NOT NULL UNIQUE,
  size       VARCHAR(50) NULL,
  color      VARCHAR(50) NULL,
  price      DECIMAL(10,2) NOT NULL,
  stock_qty  INT NOT NULL DEFAULT 0,
  weight_kg  DECIMAL(6,2) NOT NULL DEFAULT 0.25,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Product Images
CREATE TABLE IF NOT EXISTS product_images (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  url        VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Carts & Cart Items
CREATE TABLE IF NOT EXISTS carts (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NULL UNIQUE,
  session_id VARCHAR(128) NULL UNIQUE,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cart_items (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  cart_id    INT NOT NULL,
  variant_id INT NOT NULL,
  qty        INT NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_cart_variant (cart_id, variant_id),
  FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. Orders & Order Items
CREATE TABLE IF NOT EXISTS orders (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(50) NOT NULL UNIQUE,
  buyer_id     INT NULL,
  status       ENUM('placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'returned', 'cancelled') NOT NULL DEFAULT 'placed',
  subtotal     DECIMAL(10,2) NOT NULL,
  shipping_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  discount     DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total        DECIMAL(10,2) NOT NULL,
  address_json JSON NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_items (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  order_id   INT NOT NULL,
  variant_id INT NOT NULL,
  seller_id  INT NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  qty        INT NOT NULL,
  subtotal   DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE RESTRICT,
  FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 10. Payments
CREATE TABLE IF NOT EXISTS payments (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  order_id     INT NOT NULL,
  method       ENUM('gcash', 'maya', 'card', 'cod') NOT NULL,
  status       ENUM('pending', 'completed', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
  provider_ref VARCHAR(128) NULL,
  amount       DECIMAL(10,2) NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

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

-- 14. Cart Trend Events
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

-- SEED DATA -------------------------------------------------------------
INSERT INTO categories (id, name, slug, icon_emoji) VALUES
  (1, 'Tops & Tees',          'tops-tees',          '👕'),
  (2, 'Outerwear & Hoodies',  'outerwear-hoodies',  '🧥'),
  (3, 'Pants & Denim',        'pants-denim',        '👖'),
  (4, 'Dresses & Skirts',     'dresses-skirts',     '👗'),
  (5, 'Filipiniana & Fusion', 'filipiniana-fusion', '👘'),
  (6, 'Activewear & Basics',  'activewear-basics',  '🎽')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO promo_codes (code, type, value, min_spend, starts_at, ends_at) VALUES
  ('PALIT100', 'fixed', 100.00, 500.00, '2026-01-01 00:00:00', '2026-12-31 23:59:59'),
  ('FREESHIP', 'free_shipping', 80.00, 300.00, '2026-01-01 00:00:00', '2026-12-31 23:59:59')
ON DUPLICATE KEY UPDATE value = VALUES(value);
