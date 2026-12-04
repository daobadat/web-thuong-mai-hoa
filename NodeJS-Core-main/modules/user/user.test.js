const request = require('supertest');
const app = require('../../index');

describe('User Module Integration Tests', () => {
  const testUser = {
    email: `user_test_${Date.now()}@example.com`,
    password: 'password123',
    full_name: 'User Test',
    phone: '0901234567',
  };

  let userToken = '';
  let adminToken = '';
  let createdAddressId = '';

  beforeAll(async () => {
    const regRes = await request(app).post('/api/auth/register').send(testUser);
    if (regRes.statusCode === 200) {
      userToken = regRes.body.data.token;
    }

    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@flowershop.com',
      password: '123456',
    });
    if (adminRes.statusCode === 200) {
      adminToken = adminRes.body.data.token;
    }
  });

  // ── TC-USER-01: Cập nhật hồ sơ cá nhân ──
  it('TC-USER-01: should update user profile', async () => {
    const res = await request(app)
      .put('/api/user/profile')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ full_name: 'Updated User Name', preferred_language: 'vi' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.full_name).toBe('Updated User Name');
    expect(res.body.data.password_hash).toBeUndefined();
  });

  // ── TC-USER-02: Đổi mật khẩu sai mật khẩu cũ ──
  it('TC-USER-02: should reject change-password with wrong old password', async () => {
    const res = await request(app)
      .put('/api/user/change-password')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ old_password: 'wrongpassword', new_password: 'newpassword123' });

    expect(res.statusCode).toBe(422);
  });

  // ── TC-USER-03: Đổi mật khẩu mới quá ngắn ──
  it('TC-USER-03: should reject change-password when new password is too short', async () => {
    const res = await request(app)
      .put('/api/user/change-password')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ old_password: testUser.password, new_password: '123' });

    expect(res.statusCode).toBe(422);
  });

  // ── TC-USER-04: Đổi mật khẩu thành công ──
  it('TC-USER-04: should change password successfully', async () => {
    const res = await request(app)
      .put('/api/user/change-password')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ old_password: testUser.password, new_password: 'newpassword123' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-USER-05: Thêm địa chỉ thiếu trường bắt buộc ──
  it('TC-USER-05: should reject adding address with missing required fields', async () => {
    const res = await request(app)
      .post('/api/user/addresses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ recipient_name: 'Only Name' });

    expect(res.statusCode).toBe(422);
  });

  // ── TC-USER-06: Thêm địa chỉ mới thành công ──
  it('TC-USER-06: should add a new address', async () => {
    const res = await request(app)
      .post('/api/user/addresses')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        recipient_name: 'Nguyen Van A',
        recipient_phone: '0909998887',
        address_line: '123 Le Loi',
        ward: 'Ben Nghe',
        district: 'Quan 1',
        city: 'TP.HCM',
        is_default: true,
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('id');
    createdAddressId = res.body.data.id;
  });

  // ── TC-USER-07: Lấy danh sách địa chỉ ──
  it('TC-USER-07: should list user addresses', async () => {
    const res = await request(app)
      .get('/api/user/addresses')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  // ── TC-USER-08: Cập nhật địa chỉ ──
  it('TC-USER-08: should update an existing address', async () => {    const res = await request(app)
      .put(`/api/user/addresses/${createdAddressId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ recipient_name: 'Nguyen Van B' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.recipient_name).toBe('Nguyen Van B');
  });

  // ── TC-USER-09: Xóa địa chỉ ──
  it('TC-USER-09: should delete an address', async () => {    const res = await request(app)
      .delete(`/api/user/addresses/${createdAddressId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-USER-10: Xóa địa chỉ không tồn tại ──
  it('TC-USER-10: should return 404 when deleting non-existent address', async () => {
    const res = await request(app)
      .delete('/api/user/addresses/non-existent-address-id')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(404);
  });

  // ── TC-USER-11: Admin lấy danh sách người dùng ──
  it('TC-USER-11: should allow admin to list all users', async () => {    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-USER-12: Customer không thể truy cập /api/users ──
  it('TC-USER-12: should forbid customer from listing users', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(401);
  });
});
