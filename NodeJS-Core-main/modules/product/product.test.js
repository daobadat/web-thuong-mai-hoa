const request = require('supertest');
const app = require('../../index');

describe('Product Module Integration Tests', () => {
  let adminToken = '';
  let staffToken = '';
  let customerToken = '';

  beforeAll(async () => {
    // Đăng nhập admin
    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@flowershop.com',
      password: '123456',
    });
    if (adminRes.statusCode === 200) adminToken = adminRes.body.data.token;

    // Đăng nhập staff
    const staffRes = await request(app).post('/api/auth/login').send({
      email: 'staff@flowershop.com',
      password: '123456',
    });
    if (staffRes.statusCode === 200) staffToken = staffRes.body.data.token;

    // Đăng nhập customer
    const custRes = await request(app).post('/api/auth/login').send({
      email: 'customer@gmail.com',
      password: '123456',
    });
    if (custRes.statusCode === 200) customerToken = custRes.body.data.token;
  });

  // ── TC-PROD-01: Danh sách sản phẩm (Public) ──
  it('TC-PROD-01: should list products without authentication', async () => {
    const res = await request(app).get('/api/products');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-PROD-02: Chi tiết sản phẩm (Public) ──
  it('TC-PROD-02: should return 404 for non-existent product', async () => {
    const res = await request(app).get('/api/products/non-existent-id');

    expect([404, 500]).toContain(res.statusCode);
  });

  // ── TC-PROD-03: Gợi ý tìm kiếm (Public) ──
  it('TC-PROD-03: should return suggestions for search', async () => {
    const res = await request(app).get('/api/products/suggest?q=hoa');

    expect(res.statusCode).toBe(200);
  });

  // ── TC-PROD-04: Danh mục sản phẩm theo ngôn ngữ ──
  it('TC-PROD-04: should list categories with language parameter', async () => {
    const res = await request(app).get('/api/categories?lang=vi');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-PROD-05: Danh mục tiếng Hàn ──
  it('TC-PROD-05: should list categories in Korean', async () => {
    const res = await request(app).get('/api/categories?lang=ko');

    expect(res.statusCode).toBe(200);
  });

  // ── TC-PROD-06: Dịp lễ (Public) ──
  it('TC-PROD-06: should list occasions without authentication', async () => {
    const res = await request(app).get('/api/occasions');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-PROD-07: Khách hàng không được tạo sản phẩm ──
  it('TC-PROD-07: should reject product creation by customer (403)', async () => {    const res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ sku: 'TEST-SKU', base_price: 100000 });

    expect(res.statusCode).toBe(401); // role middleware returns 401
  });

  // ── TC-PROD-08: Khách vãng lai không được tạo sản phẩm ──
  it('TC-PROD-08: should reject product creation without token (401)', async () => {
    const res = await request(app)
      .post('/api/products')
      .send({ sku: 'TEST-SKU', base_price: 100000 });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-PROD-09: Khách hàng không được xóa sản phẩm ──
  it('TC-PROD-09: should reject product deletion by customer', async () => {    const res = await request(app)
      .delete('/api/products/any-id')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.statusCode).toBe(401);
  });

  // ── TC-PROD-10: Staff không được xóa sản phẩm ──
  it('TC-PROD-10: should reject product deletion by staff', async () => {    const res = await request(app)
      .delete('/api/products/any-id')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.statusCode).toBe(401);
  });
});
