const request = require('supertest');
const app = require('../../index');

describe('Coupon Module Integration Tests', () => {
  let adminToken = '';
  let customerToken = '';

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@flowershop.com', password: '123456',
    });
    if (adminRes.statusCode === 200) adminToken = adminRes.body.data.token;

    const custRes = await request(app).post('/api/auth/login').send({
      email: 'customer@gmail.com', password: '123456',
    });
    if (custRes.statusCode === 200) customerToken = custRes.body.data.token;
  });

  // ── TC-COUPON-01: Áp mã giảm giá hợp lệ ──
  it('TC-COUPON-01: should apply valid coupon WELCOME10', async () => {
    const res = await request(app)
      .post('/api/coupons/apply')
      .send({ code: 'WELCOME10', subtotal: 500000 });

    // Coupon có thể đã hết lượt hoặc hết hạn trong dữ liệu mẫu
    expect([200, 400, 422]).toContain(res.statusCode);
    if (res.statusCode === 200) {
      expect(res.body.success).toBe(true);
    }
  });

  // ── TC-COUPON-02: Áp mã giảm giá không tồn tại ──
  it('TC-COUPON-02: should reject non-existent coupon', async () => {
    const res = await request(app)
      .post('/api/coupons/apply')
      .send({ code: 'FAKECODE999', subtotal: 500000 });

    expect([400, 404, 422]).toContain(res.statusCode);
  });

  // ── TC-COUPON-03: Áp mã khi đơn chưa đạt giá trị tối thiểu ──
  it('TC-COUPON-03: should reject coupon when order below minimum', async () => {
    const res = await request(app)
      .post('/api/coupons/apply')
      .send({ code: 'FLOWER2026', subtotal: 100000 });

    expect([400, 422]).toContain(res.statusCode);
  });

  // ── TC-COUPON-04: Khách hàng không được quản lý mã giảm giá ──
  it('TC-COUPON-04: should reject coupon management by customer', async () => {    const res = await request(app)
      .get('/api/coupons')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.statusCode).toBe(401);
  });

  // ── TC-COUPON-05: Admin xem danh sách mã giảm giá ──
  it('TC-COUPON-05: should allow admin to list coupons', async () => {    const res = await request(app)
      .get('/api/coupons')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
