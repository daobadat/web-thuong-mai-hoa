const request = require('supertest');
const app = require('../../index');

describe('Order & Payment Integration Tests', () => {
  let customerToken = '';
  let adminToken = '';
  let staffToken = '';

  beforeAll(async () => {
    const custRes = await request(app).post('/api/auth/login').send({
      email: 'customer@gmail.com', password: 'password',
    });
    if (custRes.statusCode === 200) customerToken = custRes.body.data.token;

    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@flowershop.com', password: 'password',
    });
    if (adminRes.statusCode === 200) adminToken = adminRes.body.data.token;

    const staffRes = await request(app).post('/api/auth/login').send({
      email: 'staff@flowershop.com', password: 'password',
    });
    if (staffRes.statusCode === 200) staffToken = staffRes.body.data.token;
  });

  // ── TC-ORDER-01: Checkout khi giỏ hàng trống ──
  it('TC-ORDER-01: should reject checkout with empty cart', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .post('/api/orders/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        recipient_name: 'Nguyen Van A',
        recipient_phone: '0901234567',
        delivery_address: 'Ha Noi',
        payment_method: 'cod',
      });

    expect([400, 422]).toContain(res.statusCode);
  });

  // ── TC-ORDER-02: Checkout không đăng nhập ──
  it('TC-ORDER-02: should reject checkout without authentication', async () => {
    const res = await request(app)
      .post('/api/orders/checkout')
      .send({
        recipient_name: 'Nguyen Van A',
        recipient_phone: '0901234567',
        delivery_address: 'Ha Noi',
        payment_method: 'cod',
      });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-ORDER-03: Xem đơn hàng của tôi ──
  it('TC-ORDER-03: should list my orders', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .get('/api/orders/my-orders')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-ORDER-04: Khách không xem được toàn bộ đơn ──
  it('TC-ORDER-04: should reject listing all orders by customer', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.statusCode).toBe(401);
  });

  // ── TC-ORDER-05: Admin/Staff xem toàn bộ đơn ──
  it('TC-ORDER-05: should allow admin to list all orders', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-ORDER-06: Khách không cập nhật trạng thái đơn ──
  it('TC-ORDER-06: should reject status update by customer', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .put('/api/orders/any-order-id/status')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ status: 'confirmed' });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-ORDER-07: Lấy khung giờ giao hàng (Public) ──
  it('TC-ORDER-07: should return delivery slots', async () => {
    const res = await request(app).get('/api/delivery-slots');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-PAY-01: Webhook VietQR với API key sai ──
  it('TC-PAY-01: should reject webhook with wrong API key', async () => {
    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Authorization', 'Bearer wrong-api-key')
      .send({
        id: 'tx-001',
        content: 'KFLOWER FLW-123456',
        transferAmount: 500000,
        transferType: 'in',
      });

    expect([400, 401, 500]).toContain(res.statusCode);
  });

  // ── TC-PAY-02: Polling trạng thái đơn không tồn tại ──
  it('TC-PAY-02: should return 404 for non-existent order status', async () => {
    if (!customerToken) return;
    const res = await request(app)
      .get('/api/payments/status/FLW-NONEXISTENT')
      .set('Authorization', `Bearer ${customerToken}`);

    expect([404, 500]).toContain(res.statusCode);
  });

  // ── TC-PAY-03: MoMo create cần đăng nhập ──
  it('TC-PAY-03: should reject momo-create without authentication', async () => {
    const res = await request(app)
      .post('/api/payments/momo-create')
      .send({ orderId: 'fake-id' });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-PAY-04: VNPay create cần đăng nhập ──
  it('TC-PAY-04: should reject vnpay-create without authentication', async () => {
    const res = await request(app)
      .post('/api/payments/vnpay-create')
      .send({ orderId: 'fake-id' });

    expect(res.statusCode).toBe(401);
  });

  // ── TC-ORDER-08: Hủy đơn cần đăng nhập ──
  it('TC-ORDER-08: should reject cancelling order without authentication', async () => {
    const res = await request(app).post('/api/orders/non-existent-id/cancel');
    expect(res.statusCode).toBe(401);
  });

  // ── TC-ORDER-09: Hủy đơn không tồn tại trả 404 ──
  it('TC-ORDER-09: should return 404 when cancelling non-existent order', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      email: `cancel_test_${Date.now()}@example.com`,
      password: 'password123',
      full_name: 'Cancel Test User',
    });
    const token = reg.body?.data?.token;
    expect(token).toBeTruthy();

    const res = await request(app)
      .post('/api/orders/non-existent-id/cancel')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(404);
  });

  // ── TC-ORDER-10: Tra cứu đơn chưa thanh toán QR trả về kèm qrUrl ──
  it('TC-ORDER-10: should attach qrUrl when tracking unpaid bank_transfer order', async () => {
    const orderService = require('./services/orderService');
    const { Order } = require('models');
    const fakeOrder = Order.build({
      id: 99999,
      order_number: 'FLW-TEST-QR-001',
      status: 'pending',
      payment_status: 'unpaid',
      payment_method: 'bank_transfer',
      total_amount: '1800000.00',
      expires_at: new Date(Date.now() + 10 * 60 * 1000),
    });
    const spy = jest.spyOn(Order, 'findOne').mockResolvedValueOnce(fakeOrder);

    try {
      const res = await request(app).get('/api/orders/track/FLW-TEST-QR-001');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.qrUrl).toContain('1800000');
      expect(res.body.data.qrUrl).toContain('FLW-TEST-QR-001');
      expect(res.body.data.is_payment_expired).toBe(false);
    } finally {
      spy.mockRestore();
      void orderService;
    }
  });
});
