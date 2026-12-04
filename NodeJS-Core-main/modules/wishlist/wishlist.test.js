const request = require('supertest');
const app = require('../../index');

describe('Wishlist Module Integration Tests', () => {
  let userToken = '';
  let productId = '';

  beforeAll(async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      email: `wishlist_user_${Date.now()}@example.com`,
      password: 'password123',
      full_name: 'Wishlist Tester',
    });
    if (regRes.statusCode === 200) userToken = regRes.body.data.token;

    const prodRes = await request(app).get('/api/products');
    if (prodRes.statusCode === 200 && prodRes.body.data) {
      const products = prodRes.body.data.rows || prodRes.body.data.products || prodRes.body.data;
      if (Array.isArray(products) && products.length > 0) {
        productId = products[0].id;
      }
    }
  });

  // ── TC-WISH-01: Chưa đăng nhập không thể xem wishlist ──
  it('TC-WISH-01: should reject unauthenticated wishlist access', async () => {
    const res = await request(app).get('/api/wishlist');

    expect(res.statusCode).toBe(401);
  });

  // ── TC-WISH-02: Thêm sản phẩm không tồn tại vào wishlist ──
  it('TC-WISH-02: should return 404 when adding non-existent product', async () => {
    const res = await request(app)
      .post('/api/wishlist/non-existent-product-id')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(404);
  });

  // ── TC-WISH-03: Thêm sản phẩm vào wishlist ──
  it('TC-WISH-03: should add product to wishlist', async () => {    const res = await request(app)
      .post(`/api/wishlist/${productId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.message).toBe('Product added to wishlist');
  });

  // ── TC-WISH-04: Thêm trùng sản phẩm vào wishlist ──
  it('TC-WISH-04: should handle adding duplicate product to wishlist gracefully', async () => {    const res = await request(app)
      .post(`/api/wishlist/${productId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.message).toBe('Product already in wishlist');
  });

  // ── TC-WISH-05: Xem danh sách wishlist ──
  it('TC-WISH-05: should list user wishlist items', async () => {
    const res = await request(app)
      .get('/api/wishlist')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    if (productId) {
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    }
  });

  // ── TC-WISH-06: Xóa sản phẩm khỏi wishlist ──
  it('TC-WISH-06: should remove product from wishlist', async () => {    const res = await request(app)
      .delete(`/api/wishlist/${productId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-WISH-07: Xóa sản phẩm không có trong wishlist ──
  it('TC-WISH-07: should return 404 when removing product not in wishlist', async () => {
    const res = await request(app)
      .delete('/api/wishlist/non-existent-product-id')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(404);
  });
});
