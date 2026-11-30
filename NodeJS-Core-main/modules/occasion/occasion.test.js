const request = require('supertest');
const app = require('../../index');

describe('Occasion Module Integration Tests', () => {
  let adminToken = '';
  let customerToken = '';
  let createdOccasionId = '';

  beforeAll(async () => {
    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@flowershop.com',
      password: 'password',
    });
    if (adminRes.statusCode === 200) adminToken = adminRes.body.data.token;

    const regRes = await request(app).post('/api/auth/register').send({
      email: `occasion_cust_${Date.now()}@example.com`,
      password: 'password123',
      full_name: 'Occasion Customer',
    });
    if (regRes.statusCode === 200) customerToken = regRes.body.data.token;
  });

  // ── TC-OCC-01: Lấy danh sách dịp lễ (Public) ──
  it('TC-OCC-01: should list active occasions', async () => {
    const res = await request(app).get('/api/occasions');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  // ── TC-OCC-02: Lấy chi tiết dịp lễ không tồn tại ──
  it('TC-OCC-02: should return 404 for non-existent occasion', async () => {
    const res = await request(app).get('/api/occasions/non-existent-occasion-id');

    expect(res.statusCode).toBe(404);
  });

  // ── TC-OCC-03: Customer không được tạo dịp lễ ──
  it('TC-OCC-03: should reject occasion creation by customer', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .post('/api/occasions')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ slug: `cust-occ-${Date.now()}`, name: 'Test Occasion' });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-OCC-04: Admin tạo dịp lễ thiếu trường bắt buộc ──
  it('TC-OCC-04: should reject occasion creation without required fields', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .post('/api/occasions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Missing slug and name' });

    expect(res.statusCode).toBe(422);
  });

  // ── TC-OCC-05: Admin tạo dịp lễ thành công ──
  it('TC-OCC-05: should allow admin to create an occasion', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .post('/api/occasions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        slug: `test-occasion-${Date.now()}`,
        name: 'Ngay Test Jest',
        description: 'Mo ta dip le test',
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    createdOccasionId = res.body.data.id;
  });

  // ── TC-OCC-06: Xem chi tiết dịp lễ vừa tạo ──
  it('TC-OCC-06: should get occasion by id', async () => {
    if (!createdOccasionId) return;
    const res = await request(app).get(`/api/occasions/${createdOccasionId}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(createdOccasionId);
  });

  // ── TC-OCC-07: Admin cập nhật dịp lễ ──
  it('TC-OCC-07: should allow admin to update an occasion', async () => {
    if (!adminToken || !createdOccasionId) return;
    const res = await request(app)
      .put(`/api/occasions/${createdOccasionId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Ngay Test Jest Updated' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-OCC-08: Admin xóa dịp lễ ──
  it('TC-OCC-08: should allow admin to delete an occasion', async () => {
    if (!adminToken || !createdOccasionId) return;
    const res = await request(app)
      .delete(`/api/occasions/${createdOccasionId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
