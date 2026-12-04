const request = require('supertest');
const app = require('../../index');

describe('Review Module Integration Tests', () => {
  let userToken = '';
  let productId = '';
  let createdReviewId = '';

  beforeAll(async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      email: `review_user_${Date.now()}@example.com`,
      password: 'password123',
      full_name: 'Review Tester',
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

  // ── TC-REV-01: Lấy danh sách đánh giá theo sản phẩm (Public) ──
  it('TC-REV-01: should list reviews for a product', async () => {    const res = await request(app).get(`/api/products/${productId}/reviews`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('reviews');
    expect(Array.isArray(res.body.data.reviews)).toBe(true);
  });

  // ── TC-REV-02: Chưa đăng nhập không được tạo đánh giá ──
  it('TC-REV-02: should reject review creation without auth', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .send({ product_id: productId || 'any', rating: 5, comment: 'Great!' });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-REV-03: Rating không hợp lệ (> 5) ──
  it('TC-REV-03: should reject review with invalid rating', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ product_id: productId || 'any', rating: 6, comment: 'Too high' });

    expect(res.statusCode).toBe(422);
  });

  // ── TC-REV-04: Đánh giá sản phẩm không tồn tại ──
  it('TC-REV-04: should return 404 when reviewing non-existent product', async () => {
    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ product_id: 'non-existent-product-id', rating: 5, comment: 'Nice' });

    expect(res.statusCode).toBe(404);
  });

  // ── TC-REV-05: Tạo đánh giá thành công ──
  it('TC-REV-05: should create a product review successfully', async () => {    const res = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        product_id: productId,
        rating: 5,
        comment: 'Hoa tuoi rat dep, giao nhanh!',
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    createdReviewId = res.body.data.id;
  });

  // ── TC-REV-06: Xóa đánh giá của chính mình ──
  it('TC-REV-06: should delete own review', async () => {    const res = await request(app)
      .delete(`/api/reviews/${createdReviewId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-REV-07: Xóa đánh giá không tồn tại ──
  it('TC-REV-07: should return 404 when deleting non-existent review', async () => {
    const res = await request(app)
      .delete('/api/reviews/non-existent-review-id')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(404);
  });
});
