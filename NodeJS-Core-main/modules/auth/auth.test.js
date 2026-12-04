const request = require('supertest');
const app = require('../../index');

describe('Auth Module Integration Tests', () => {
  const testUser = {
    email: `testuser_${Date.now()}@example.com`,
    password: 'password123',
    full_name: 'Test Jest User',
    phone: '0988776655',
  };

  let token = '';

  // ── TC-AUTH-01: Đăng ký tài khoản mới ──
  it('TC-AUTH-01: should register a new user successfully', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(testUser);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('token');
    expect(res.body.data.user.email).toBe(testUser.email);
    expect(res.body.data.user.role).toBe('customer');
  });

  // ── TC-AUTH-02: Đăng ký trùng email ──
  it('TC-AUTH-02: should reject registration with duplicate email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(testUser);

    expect(res.statusCode).toBe(422);
  });

  // ── TC-AUTH-03: Đăng ký thiếu trường bắt buộc ──
  it('TC-AUTH-03: should reject registration without password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'nopass@example.com', full_name: 'No Pass' });

    expect(res.statusCode).toBe(422);
  });

  // ── TC-AUTH-04: Đăng nhập thành công ──
  it('TC-AUTH-04: should login successfully with valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testUser.email,
        password: testUser.password,
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data).toHaveProperty('token');
    expect(res.body.data).toHaveProperty('refreshToken');
    expect(res.body.data.user.email).toBe(testUser.email);
    token = res.body.data.token;
  });

  // ── TC-AUTH-05: Đăng nhập sai mật khẩu ──
  it('TC-AUTH-05: should fail login with wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testUser.email,
        password: 'wrongpassword',
      });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  // ── TC-AUTH-06: Đăng nhập email không tồn tại ──
  it('TC-AUTH-06: should fail login with non-existent email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'nonexistent@example.com',
        password: 'anypassword',
      });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-AUTH-07: Đăng nhập thiếu email ──
  it('TC-AUTH-07: should reject login without email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ password: 'password123' });

    expect(res.statusCode).toBe(422);
  });

  // ── TC-AUTH-08: Lấy hồ sơ người dùng bằng JWT ──
  it('TC-AUTH-08: should get current user profile with valid JWT', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.email).toBe(testUser.email);
    // Phải ẩn password_hash
    expect(res.body.data.password_hash).toBeUndefined();
  });

  // ── TC-AUTH-09: Truy cập /me không có token ──
  it('TC-AUTH-09: should reject /me without token', async () => {
    const res = await request(app)
      .get('/api/auth/me');

    expect(res.statusCode).toBe(401);
  });

  // ── TC-AUTH-10: Truy cập /me với token sai ──
  it('TC-AUTH-10: should reject /me with invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.token.here');

    expect(res.statusCode).toBe(401);
  });

  // ── TC-AUTH-11: Quên mật khẩu ──
  it('TC-AUTH-11: should accept forgot-password even for non-existent email (no enumeration)', async () => {
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'doesnotexist@example.com' });

    expect(res.statusCode).toBe(200);
  });

  // ── TC-AUTH-12: Đặt lại mật khẩu với token sai ──
  it('TC-AUTH-12: should reject reset-password with invalid token', async () => {
    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'invalidtoken', password: 'newpassword123' });

    expect(res.statusCode).toBe(422);
  });

  // ── TC-AUTH-13: Google Client ID ──
  it('TC-AUTH-13: should return Google Client ID', async () => {
    const res = await request(app)
      .get('/api/auth/google/client-id');

    expect(res.statusCode).toBe(200);
    expect(res.body.data).toHaveProperty('clientId');
  });

  // ── TC-AUTH-14: Đăng ký không cho phép nâng quyền (role escalation) ──
  it('TC-AUTH-14: should force role=customer even if client sends role=admin on register', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: `role_esc_${Date.now()}@example.com`,
        password: 'password123',
        full_name: 'Role Escalation Test',
        role: 'admin',
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.role).toBe('customer');
  });
});
