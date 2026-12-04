const request = require('supertest');
const app = require('../../index');
const notificationService = require('./services/notificationService');

describe('Notification Module Integration Tests', () => {
  let userToken = '';
  let userId = '';
  let createdNotificationId = '';

  beforeAll(async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      email: `notif_user_${Date.now()}@example.com`,
      password: 'password123',
      full_name: 'Notification Tester',
    });
    if (regRes.statusCode === 200) {
      userToken = regRes.body.data.token;
      userId = regRes.body.data.user.id;
      const notif = await notificationService.create(
        userId,
        'order_update',
        'Test Notification',
        'Don hang cua ban da duoc tao'
      );
      createdNotificationId = notif.id;
    }
  });

  // ── TC-NOTIF-01: Chưa đăng nhập không thể xem thông báo ──
  it('TC-NOTIF-01: should reject unauthenticated access to notifications', async () => {
    const res = await request(app).get('/api/notifications');

    expect(res.statusCode).toBe(401);
  });

  // ── TC-NOTIF-02: Lấy danh sách thông báo ──
  it('TC-NOTIF-02: should list notifications for authenticated user', async () => {
    const res = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('notifications');
    expect(Array.isArray(res.body.data.notifications)).toBe(true);
    expect(res.body.data.total).toBeGreaterThanOrEqual(1);
  });

  // ── TC-NOTIF-03: Đánh dấu đã đọc 1 thông báo ──
  it('TC-NOTIF-03: should mark a notification as read', async () => {    const res = await request(app)
      .put(`/api/notifications/${createdNotificationId}/read`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.is_read).toBe(true);
  });

  // ── TC-NOTIF-04: Đánh dấu đã đọc thông báo không tồn tại ──
  it('TC-NOTIF-04: should return 404 when marking non-existent notification as read', async () => {
    const res = await request(app)
      .put('/api/notifications/non-existent-id/read')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(404);
  });

  // ── TC-NOTIF-05: Đánh dấu tất cả thông báo đã đọc ──
  it('TC-NOTIF-05: should mark all notifications as read', async () => {
    const res = await request(app)
      .put('/api/notifications/read-all')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-NOTIF-06: Xóa thông báo ──
  it('TC-NOTIF-06: should delete a notification', async () => {    const res = await request(app)
      .delete(`/api/notifications/${createdNotificationId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  // ── TC-NOTIF-07: Xóa thông báo không tồn tại ──
  it('TC-NOTIF-07: should return 404 when deleting non-existent notification', async () => {
    const res = await request(app)
      .delete('/api/notifications/non-existent-id')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.statusCode).toBe(404);
  });
});
