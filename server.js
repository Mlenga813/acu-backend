// ============================================================
//   ACU MANAGEMENT SYSTEM - Node.js Backend Server
//   Connects your dashboard to Aiven MySQL database
//   Arusha Cooperative Union (ACU)
// ============================================================

const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // serves your dashboard HTML

// ── DATABASE CONNECTION ──
const dbConfig = {
  host:     process.env.DB_HOST     || 'mysql-202166ef-tunumlenga-e373.g.aivencloud.com',
  port:     parseInt(process.env.DB_PORT) || 26060,
  user:     process.env.DB_USER     || 'avnadmin',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'defaultdb',
  ssl: { rejectUnauthorized: false } // required for Aiven
};

let pool;
async function getPool() {
  if (!pool) {
    pool = mysql.createPool(dbConfig);
  }
  return pool;
}

// ── TEST CONNECTION ──
app.get('/api/health', async (req, res) => {
  try {
    const db = await getPool();
    await db.query('SELECT 1');
    res.json({ status: 'connected', message: '✅ Connected to ACU Aiven Database!' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ── AMCOS ──
app.get('/api/amcos', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT a.*, d.district_name 
      FROM amcos a 
      LEFT JOIN districts d ON a.district_id = d.district_id
      WHERE a.is_active = 1
      ORDER BY a.amco_name
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/amcos/:id', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT a.*, d.district_name FROM amcos a
      LEFT JOIN districts d ON a.district_id = d.district_id
      WHERE a.amco_id = ?`, [req.params.id]);
    res.json(rows[0] || {});
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── EMPLOYEES ──
app.get('/api/employees', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT e.*, d.dept_name 
      FROM employees e
      LEFT JOIN departments d ON e.dept_id = d.dept_id
      WHERE e.is_active = 1
      ORDER BY e.dept_id, e.last_name
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── DEPARTMENTS ──
app.get('/api/departments', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query('SELECT * FROM departments ORDER BY dept_name');
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── SEEDS STOCK ──
app.get('/api/seeds/stock', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT st.seed_id, st.seed_name, st.variety, st.supplier_name, 
             st.unit, st.unit_price,
             ss.quantity_available, ss.expiry_date, ss.warehouse_location
      FROM seed_types st
      LEFT JOIN seed_stock ss ON st.seed_id = ss.seed_id
      ORDER BY st.seed_name
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── SEEDS SUPPLY ──
app.get('/api/seeds/supply', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT ss.*, a.amco_name, st.seed_name,
             CONCAT(e.first_name,' ',e.last_name) AS supplied_by_name
      FROM seed_supply ss
      JOIN amcos a ON ss.amco_id = a.amco_id
      JOIN seed_types st ON ss.seed_id = st.seed_id
      LEFT JOIN employees e ON ss.supplied_by = e.employee_id
      ORDER BY ss.supply_date DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── FERTILIZERS STOCK ──
app.get('/api/fertilizers/stock', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT ft.*, fs.bags_available, fs.received_date, fs.warehouse_location
      FROM fertilizer_types ft
      LEFT JOIN fertilizer_stock fs ON ft.fertilizer_id = fs.fertilizer_id
      ORDER BY ft.fertilizer_name
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── FERTILIZERS SUPPLY ──
app.get('/api/fertilizers/supply', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT fs.*, a.amco_name, ft.fertilizer_name,
             CONCAT(e.first_name,' ',e.last_name) AS supplied_by_name
      FROM fertilizer_supply fs
      JOIN amcos a ON fs.amco_id = a.amco_id
      JOIN fertilizer_types ft ON fs.fertilizer_id = ft.fertilizer_id
      LEFT JOIN employees e ON fs.supplied_by = e.employee_id
      ORDER BY fs.supply_date DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── PRODUCE SALES ──
app.get('/api/sales', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT ps.*, a.amco_name, c.crop_name, b.buyer_name,
             CONCAT(e.first_name,' ',e.last_name) AS facilitated_by_name
      FROM produce_sales ps
      JOIN amcos a ON ps.amco_id = a.amco_id
      JOIN crops c ON ps.crop_id = c.crop_id
      JOIN buyers b ON ps.buyer_id = b.buyer_id
      LEFT JOIN employees e ON ps.facilitated_by = e.employee_id
      ORDER BY ps.sale_date DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── FARMS ──
app.get('/api/farms', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT f.*, d.district_name,
             CONCAT(e.first_name,' ',e.last_name) AS manager_name
      FROM farms f
      LEFT JOIN districts d ON f.district_id = d.district_id
      LEFT JOIN employees e ON f.managed_by = e.employee_id
      WHERE f.is_active = 1
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── FARM PRODUCTION ──
app.get('/api/farms/production', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT fp.*, f.farm_name, c.crop_name
      FROM farm_production fp
      JOIN farms f ON fp.farm_id = f.farm_id
      JOIN crops c ON fp.crop_id = c.crop_id
      ORDER BY fp.season_year DESC, fp.harvest_date DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── LIVESTOCK ──
app.get('/api/livestock', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT lr.*, f.farm_name, lt.type_name, lt.category
      FROM livestock_records lr
      JOIN farms f ON lr.farm_id = f.farm_id
      JOIN livestock_types lt ON lr.type_id = lt.type_id
      ORDER BY lr.record_date DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── BUILDINGS & RENTALS ──
app.get('/api/buildings', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT b.*, d.district_name,
             CONCAT(e.first_name,' ',e.last_name) AS manager_name
      FROM buildings b
      LEFT JOIN districts d ON b.district_id = d.district_id
      LEFT JOIN employees e ON b.managed_by = e.employee_id
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/rentals', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT ra.*, t.tenant_name, t.phone, t.tenant_type,
             ru.unit_number, ru.unit_type, ru.size_sqm,
             b.building_name
      FROM rental_agreements ra
      JOIN tenants t ON ra.tenant_id = t.tenant_id
      JOIN rental_units ru ON ra.unit_id = ru.unit_id
      JOIN buildings b ON ru.building_id = b.building_id
      WHERE ra.is_active = 1
      ORDER BY b.building_name, ru.unit_number
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/rent-payments', async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(`
      SELECT rp.*, t.tenant_name, b.building_name, ru.unit_number
      FROM rent_payments rp
      JOIN rental_agreements ra ON rp.agreement_id = ra.agreement_id
      JOIN tenants t ON ra.tenant_id = t.tenant_id
      JOIN rental_units ru ON ra.unit_id = ru.unit_id
      JOIN buildings b ON ru.building_id = b.building_id
      ORDER BY rp.payment_date DESC
    `);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── DASHBOARD SUMMARY (all stats in one call) ──
app.get('/api/dashboard', async (req, res) => {
  try {
    const db = await getPool();

    const [[amcos]]       = await db.query('SELECT COUNT(*) AS total FROM amcos WHERE is_active=1');
    const [[employees]]   = await db.query('SELECT COUNT(*) AS total FROM employees WHERE is_active=1');
    const [[seedStock]]   = await db.query('SELECT SUM(quantity_available) AS total_kg FROM seed_stock');
    const [[fertiStock]]  = await db.query('SELECT SUM(bags_available) AS total_bags FROM fertilizer_stock');
    const [[salesTotal]]  = await db.query('SELECT SUM(total_amount) AS total, SUM(amount_paid) AS paid FROM produce_sales');
    const [[seedDebt]]    = await db.query('SELECT SUM(total_amount-amount_paid) AS debt FROM seed_supply WHERE payment_status != "Paid"');
    const [[fertiDebt]]   = await db.query('SELECT SUM(total_amount-amount_paid) AS debt FROM fertilizer_supply WHERE payment_status != "Paid"');
    const [[rentalIncome]]= await db.query('SELECT SUM(monthly_rent) AS monthly FROM rental_agreements WHERE is_active=1');
    const [[livestock]]   = await db.query('SELECT SUM(quantity) AS total FROM livestock_records lr WHERE record_date=(SELECT MAX(record_date) FROM livestock_records WHERE farm_id=lr.farm_id AND type_id=lr.type_id)');

    res.json({
      amcos:          amcos.total,
      employees:      employees.total,
      seed_stock_kg:  seedStock.total_kg || 0,
      fertilizer_bags: fertiStock.total_bags || 0,
      sales_total:    salesTotal.total || 0,
      sales_paid:     salesTotal.paid || 0,
      seed_debt:      seedDebt.debt || 0,
      fertilizer_debt: fertiDebt.debt || 0,
      rental_monthly: rentalIncome.monthly || 0,
      total_livestock: livestock.total || 0
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── REPORTS ──
app.get('/api/reports/debts', async (req, res) => {
  try {
    const db = await getPool();
    const [seedDebts] = await db.query(`
      SELECT a.amco_name, st.seed_name, ss.total_amount, ss.amount_paid,
             (ss.total_amount - ss.amount_paid) AS balance, ss.payment_status, ss.supply_date
      FROM seed_supply ss
      JOIN amcos a ON ss.amco_id = a.amco_id
      JOIN seed_types st ON ss.seed_id = st.seed_id
      WHERE ss.payment_status != 'Paid'
      ORDER BY balance DESC
    `);
    const [fertiDebts] = await db.query(`
      SELECT a.amco_name, ft.fertilizer_name, fs.total_amount, fs.amount_paid,
             (fs.total_amount - fs.amount_paid) AS balance, fs.payment_status, fs.supply_date
      FROM fertilizer_supply fs
      JOIN amcos a ON fs.amco_id = a.amco_id
      JOIN fertilizer_types ft ON fs.fertilizer_id = ft.fertilizer_id
      WHERE fs.payment_status != 'Paid'
      ORDER BY balance DESC
    `);
    res.json({ seed_debts: seedDebts, fertilizer_debts: fertiDebts });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── START SERVER ──
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`
  ====================================================
  🌾  ACU Management System Backend
  ====================================================
  ✅  Server running at: http://localhost:${PORT}
  🗄️   Database: ${dbConfig.host}
  📡  API ready!
  ====================================================
  API Endpoints:
  GET /api/health              — Test DB connection
  GET /api/dashboard           — Dashboard summary stats
  GET /api/amcos               — All 42 AMCOS
  GET /api/employees           — All employees
  GET /api/seeds/stock         — Seed stock
  GET /api/seeds/supply        — Seed supply to AMCOS
  GET /api/fertilizers/stock   — Fertilizer stock
  GET /api/fertilizers/supply  — Fertilizer supply
  GET /api/sales               — Produce sales
  GET /api/farms               — ACU farms
  GET /api/farms/production    — Farm production
  GET /api/livestock           — Livestock records
  GET /api/buildings           — Buildings
  GET /api/rentals             — Rental agreements
  GET /api/rent-payments       — Rent payment history
  GET /api/reports/debts       — Outstanding debts
  ====================================================
  `);
});
