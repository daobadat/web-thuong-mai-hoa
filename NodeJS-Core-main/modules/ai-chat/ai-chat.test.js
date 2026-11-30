const request = require('supertest');
const app = require('../../index');
const aiChatService = require('./services/aiChatService');

describe('AI Chat Module Integration Tests', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ── TC-CHAT-01: Lấy danh sách gợi ý tiếng Việt (mặc định) ──
  it('TC-CHAT-01: should return chat suggestions in Vietnamese by default', async () => {
    const res = await request(app).get('/api/chat/suggestions');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  // ── TC-CHAT-02: Lấy danh sách gợi ý tiếng Hàn ──
  it('TC-CHAT-02: should return chat suggestions in Korean when lang=ko', async () => {
    const res = await request(app).get('/api/chat/suggestions?lang=ko');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  // ── TC-CHAT-03: Gửi tin nhắn rỗng bị từ chối ──
  it('TC-CHAT-03: should reject empty chat message', async () => {
    const res = await request(app)
      .post('/api/chat/message')
      .send({ message: '   ' });

    expect([400, 422, 500]).toContain(res.statusCode);
    expect(res.body.success).toBe(false);
  });

  // ── TC-CHAT-04: Gửi tin nhắn thiếu trường message bị từ chối ──
  it('TC-CHAT-04: should reject request without message field', async () => {
    const res = await request(app)
      .post('/api/chat/message')
      .send({ lang: 'vi' });

    expect([400, 422, 500]).toContain(res.statusCode);
    expect(res.body.success).toBe(false);
  });

  // ── TC-CHAT-05: Gửi tin nhắn hợp lệ và nhận phản hồi từ AI service ──
  it('TC-CHAT-05: should process valid chat message and return AI response', async () => {
    const mockReply = {
      reply: 'Gợi ý cho bạn bó hoa hồng đỏ lãng mạn.',
      products: [],
    };
    const spy = jest.spyOn(aiChatService, 'handleChat').mockResolvedValue(mockReply);

    const res = await request(app)
      .post('/api/chat/message')
      .set('x-session-id', 'test-chat-session')
      .send({ message: 'Tư vấn hoa sinh nhật', lang: 'vi' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reply).toBe(mockReply.reply);
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Tư vấn hoa sinh nhật',
        lang: 'vi',
        sessionId: 'test-chat-session',
      })
    );
  });
});
