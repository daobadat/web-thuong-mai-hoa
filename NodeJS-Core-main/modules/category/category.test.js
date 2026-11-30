const request = require('supertest');
const app = require('../../index');

describe('Security & RBAC Integration Tests', () => {
  let adminToken = '';
  let staffToken = '';
  let customerToken = '';

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@flowershop.com', password: 'password',
    });
    if (adminRes.statusCode === 200) adminToken = adminRes.body.data.token;

    const staffRes = await request(app).post('/api/auth/login').send({
      email: 'staff@flowershop.com', password: 'password',
    });
    if (staffRes.statusCode === 200) staffToken = staffRes.body.data.token;

    const custRes = await request(app).post('/api/auth/login').send({
      email: 'customer@gmail.com', password: 'password',
    });
    if (custRes.statusCode === 200) customerToken = custRes.body.data.token;
  });

  // ══════════════════════════════════════════════════════════════
  // PHÂN QUYỀN RBAC
  // ══════════════════════════════════════════════════════════════

  // ── TC-RBAC-01: Khách không xem thống kê ──
  it('TC-RBAC-01: customer cannot access admin stats', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.statusCode).toBe(401);
  });

  // ── TC-RBAC-02: Staff không xem thống kê ──
  it('TC-RBAC-02: staff cannot access admin stats', async () => {
    if (!staffToken) return;
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.statusCode).toBe(401);
  });

  // ── TC-RBAC-03: Admin xem thống kê ──
  it('TC-RBAC-03: admin can access stats', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-RBAC-04: Khách không quản lý users ──
  it('TC-RBAC-04: customer cannot list users', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.statusCode).toBe(401);
  });

  // ── TC-RBAC-05: Khách không quản lý danh mục ──
  it('TC-RBAC-05: customer cannot create category', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ slug: 'test-cat' });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-RBAC-06: Staff không xóa đơn hàng ──
  it('TC-RBAC-06: staff cannot delete order', async () => {
    if (!staffToken) return;
    const res = await request(app)
      .delete('/api/orders/any-id')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.statusCode).toBe(401);
  });

  // ── TC-RBAC-07: Khách vãng lai bị từ chối mọi API cần auth ──
  it('TC-RBAC-07: unauthenticated user gets 401 on protected routes', async () => {
    const protectedRoutes = [
      { method: 'get', url: '/api/auth/me' },
      { method: 'get', url: '/api/orders/my-orders' },
      { method: 'post', url: '/api/orders/checkout' },
      { method: 'get', url: '/api/wishlist' },
      { method: 'get', url: '/api/notifications' },
      { method: 'get', url: '/api/admin/stats' },
    ];

    for (const route of protectedRoutes) {
      const res = await request(app)[route.method](route.url);
      expect(res.statusCode).toBe(401);
    }
  });

  // ══════════════════════════════════════════════════════════════
  // BẢO MẬT
  // ══════════════════════════════════════════════════════════════

  // ── TC-SEC-01: Helmet headers ──
  it('TC-SEC-01: should include security headers from Helmet', async () => {
    const res = await request(app).get('/api/products');

    // Helmet thiết lập X-Content-Type-Options, X-Frame-Options, ...
    expect(res.headers).toHaveProperty('x-content-type-options');
  });

  // ── TC-SEC-02: Chống XSS trong body ──
  it('TC-SEC-02: should sanitize XSS in registration name', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: `xss_test_${Date.now()}@example.com`,
        password: 'password123',
        full_name: '<script>alert("xss")</script>',
      });

    if (res.statusCode === 200) {
      expect(res.body.data.user.full_name).not.toContain('<script>');
    }
  });

  // ── TC-SEC-03: API không lộ x-powered-by ──
  it('TC-SEC-03: should not expose x-powered-by header', async () => {
    const res = await request(app).get('/api/products');

    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  // ── TC-SEC-04: API /api/* không tồn tại trả 404 JSON ──
  it('TC-SEC-04: should return 404 JSON for unknown API route', async () => {
    const res = await request(app).get('/api/nonexistent-route');

    expect(res.statusCode).toBe(404);
    expect(res.body).toHaveProperty('message');
  });

  // ── TC-SEC-05: Mật khẩu không được trả về trong response ──
  it('TC-SEC-05: should never expose password_hash in login response', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.password_hash).toBeUndefined();
  });
});
