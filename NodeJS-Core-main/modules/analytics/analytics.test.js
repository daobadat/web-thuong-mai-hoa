const request = require('supertest');
const app = require('../../index');

describe('Analytics Module Integration Tests', () => {
  let adminToken = '';
  let customerToken = '';

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@flowershop.com',
      password: 'password',
    });
    if (adminRes.statusCode === 200) adminToken = adminRes.body.data.token;

    const regRes = await request(app).post('/api/auth/register').send({
      email: `analytics_cust_${Date.now()}@example.com`,
      password: 'password123',
      full_name: 'Analytics Customer',
    });
    if (regRes.statusCode === 200) customerToken = regRes.body.data.token;
  });

  // ── TC-ANA-01: Chưa đăng nhập không thể xem thống kê ──
  it('TC-ANA-01: should reject unauthenticated access to admin stats', async () => {
    const res = await request(app).get('/api/admin/stats');

    expect(res.statusCode).toBe(401);
  });

  // ── TC-ANA-02: Customer không thể xem thống kê ──
  it('TC-ANA-02: should forbid customer from viewing admin stats', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.statusCode).toBe(401);
  });

  // ── TC-ANA-03: Admin xem thống kê mặc định ──
  it('TC-ANA-03: should allow admin to get stats with default params', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
  });

  // ── TC-ANA-04: Admin xem thống kê với months=3 và lang=ko ──
  it('TC-ANA-04: should allow admin to get stats with months=3 and lang=ko', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .get('/api/admin/stats?months=3&lang=ko')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-ANA-05: Tham số months không hợp lệ ──
  it('TC-ANA-05: should reject invalid months parameter', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .get('/api/admin/stats?months=5')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  // ── TC-ANA-06: Tham số lang không hợp lệ ──
  it('TC-ANA-06: should reject invalid lang parameter', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .get('/api/admin/stats?lang=fr')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
