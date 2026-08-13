-- Migration 001: Phase 1 Core Commerce Loop Schema
USE local_finds;

-- 1. Users Table (Role-based: buyer, seller, admin)
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  role          ENUM('buyer', 'seller', 'admin') NOT NULL DEFAULT 'buyer',
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL UNIQUE,
  phone         VARCHAR(30) NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Seller Profiles (KYC + Store setup)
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

-- 3. Addresses (Address book for buyers)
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

-- 6. Product Variants (SKU, Size, Color, Stock, Weight)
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
