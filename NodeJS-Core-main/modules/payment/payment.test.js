const request = require('supertest');
const app = require('../../index');

describe('Payment Module Integration Tests', () => {
  let userToken = '';

  beforeAll(async () => {
    if (!process.env.VNPAY_HASH_SECRET) {
      process.env.VNPAY_HASH_SECRET = 'test_vnpay_hash_secret';
    }

    const regRes = await request(app).post('/api/auth/register').send({
      email: `payment_user_${Date.now()}@example.com`,
      password: 'password123',
      full_name: 'Payment Tester',
    });
    if (regRes.statusCode === 200) userToken = regRes.body.data.token;
  });

  // ── TC-PAY-01: Webhook sai API key bị từ chối 401 ──
  it('TC-PAY-01: should reject webhook with invalid API key', async () => {
    const res = await request(app)
      .post('/api/payments/webhook')
      .set('x-api-key', 'invalid-api-key-123')
      .send({ id: 123, content: 'FLW-TEST', transferAmount: 100000 });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  // ── TC-PAY-02: Tạo thanh toán MoMo chưa đăng nhập ──
  it('TC-PAY-02: should reject momo-create without auth', async () => {
    const res = await request(app)
      .post('/api/payments/momo-create')
      .send({ orderId: '1', orderNumber: 'FLW-1', totalAmount: 100000 });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-PAY-03: Tạo thanh toán MoMo thiếu thông tin đơn hàng ──
  it('TC-PAY-03: should reject momo-create with missing fields', async () => {
    const res = await request(app)
      .post('/api/payments/momo-create')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ orderId: '1' });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  // ── TC-PAY-04: Tạo thanh toán VNPay chưa đăng nhập ──
  it('TC-PAY-04: should reject vnpay-create without auth', async () => {
    const res = await request(app)
      .post('/api/payments/vnpay-create')
      .send({ orderId: '1', orderNumber: 'FLW-1', totalAmount: 100000 });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-PAY-05: Tạo thanh toán VNPay thiếu thông tin đơn hàng ──
  it('TC-PAY-05: should reject vnpay-create with missing fields', async () => {
    const res = await request(app)
      .post('/api/payments/vnpay-create')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ orderNumber: 'FLW-1' });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  // ── TC-PAY-06: VNPay return với chữ ký không hợp lệ ──
  it('TC-PAY-06: should redirect to failed page on invalid vnpay-return signature', async () => {
    const res = await request(app)
      .get('/api/payments/vnpay-return')
      .query({ vnp_TxnRef: 'FLW-123', vnp_ResponseCode: '00', vnp_SecureHash: 'badhash' });

    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toContain('/checkout/failed');
  });

  // ── TC-PAY-07: Kiểm tra trạng thái thanh toán chưa đăng nhập ──
  it('TC-PAY-07: should reject payment status check without auth', async () => {
    const res = await request(app).get('/api/payments/status/FLW-123456');

    expect(res.statusCode).toBe(401);
  });

  // ── TC-PAY-08: Kiểm tra trạng thái đơn hàng không tồn tại ──
  it('TC-PAY-08: should return 404 for non-existent order payment status', async () => {
    const res = await request(app)
      .get('/api/payments/status/NON-EXISTENT-ORDER-999')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(404);
  });

  // ── TC-PAY-09: VNPay IPN từ chối chữ ký không hợp lệ ──
  it('TC-PAY-09: should return RspCode 97 on invalid vnpay-ipn signature', async () => {
    const res = await request(app)
      .get('/api/payments/vnpay-ipn')
      .query({ vnp_TxnRef: '00000000-0000-0000-0000-000000000000', vnp_Amount: '10000000', vnp_ResponseCode: '00', vnp_SecureHash: 'badhash' });

    expect(res.statusCode).toBe(200);
    expect(res.body.RspCode).toBe('97');
  });
});
