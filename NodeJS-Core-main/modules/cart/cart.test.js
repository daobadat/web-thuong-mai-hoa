const request = require('supertest');
const app = require('../../index');

describe('Cart Module Integration Tests', () => {
  let customerToken = '';
  const sessionId = `test-session-${Date.now()}`;
  let productId = '';

  beforeAll(async () => {
    // Đăng nhập customer
    const custRes = await request(app).post('/api/auth/login').send({
      email: 'customer@gmail.com',
      password: 'password',
    });
    if (custRes.statusCode === 200) customerToken = custRes.body.data.token;

    // Lấy 1 product ID để test
    const prodRes = await request(app).get('/api/products');
    if (prodRes.statusCode === 200 && prodRes.body.data) {
      const products = prodRes.body.data.rows || prodRes.body.data.products || prodRes.body.data;
      if (Array.isArray(products) && products.length > 0) {
        productId = products[0].id;
      }
    }
  });

  // ── TC-CART-01: Khách vãng lai thêm sản phẩm bằng x-session-id ──
  it('TC-CART-01: should add product to guest cart with x-session-id', async () => {
    if (!productId) return;
    const res = await request(app)
      .post('/api/cart/add')
      .set('x-session-id', sessionId)
      .send({ product_id: productId, quantity: 1 });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-CART-02: Xem giỏ hàng khách vãng lai ──
  it('TC-CART-02: should view guest cart', async () => {
    const res = await request(app)
      .get('/api/cart')
      .set('x-session-id', sessionId);

    expect(res.statusCode).toBe(200);
  });

  // ── TC-CART-03: Khách đăng nhập thêm sản phẩm vào giỏ ──
  it('TC-CART-03: should add product to authenticated user cart', async () => {
    if (!productId || !customerToken) return;
    const res = await request(app)
      .post('/api/cart/add')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ product_id: productId, quantity: 2 });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-CART-04: Xem giỏ hàng đã đăng nhập ──
  it('TC-CART-04: should view authenticated user cart', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-CART-05: Thêm sản phẩm không tồn tại ──
  it('TC-CART-05: should handle adding non-existent product', async () => {
    const res = await request(app)
      .post('/api/cart/add')
      .set('x-session-id', sessionId)
      .send({ product_id: 'non-existent-product-id', quantity: 1 });

    expect([400, 404, 422, 500]).toContain(res.statusCode);
  });

  // ── TC-CART-06: Thêm số lượng không hợp lệ ──
  it('TC-CART-06: should reject invalid quantity', async () => {
    if (!productId) return;
    const res = await request(app)
      .post('/api/cart/add')
      .set('x-session-id', sessionId)
      .send({ product_id: productId, quantity: 0 });

    expect([400, 422]).toContain(res.statusCode);
  });
});
