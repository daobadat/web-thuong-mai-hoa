const orderService = require("modules/order/services/orderService");
const responseUtils = require("utils/responseUtils");
const analyticsService = require("modules/analytics/services/analyticsService");

const orderController = {
  checkout: async (req, res) => {
    try {
      const userId = req.user.userId;
      const order = await orderService.checkout(userId, req.body);
      analyticsService.clearCache();
      return responseUtils.ok(res, order);
    } catch (err) {
      if (err.statusCode === 400) return responseUtils.invalidated(res, { message: err.message });
      return responseUtils.error(res, err.message);
    }
  },

  index: async (req, res) => {
    try {
      const orders = await orderService.listAllOrders(req.query);
      return responseUtils.ok(res, orders);
    } catch (err) {
      return responseUtils.error(res, err.message);
    }
  },

  userOrders: async (req, res) => {
    try {
      const userId = req.user.userId;
      const orders = await orderService.listUserOrders(userId, req.query);
      return responseUtils.ok(res, orders);
    } catch (err) {
      return responseUtils.error(res, err.message);
    }
  },

  track: async (req, res) => {
    try {
      const order = await orderService.trackOrder(req.params.keyword);
      if (!order) return responseUtils.notFound(res, "Không tìm thấy đơn hàng");
      return responseUtils.ok(res, order);
    } catch (err) {
      return responseUtils.error(res, err.message);
    }
  },

  show: async (req, res) => {
    try {
      const userId = req.user.role === "admin" || req.user.role === "staff" ? null : req.user.userId;
      const order = await orderService.getOrderById(req.params.id, userId);
      if (!order) return responseUtils.notFound(res);
      return responseUtils.ok(res, order);
    } catch (err) {
      return responseUtils.error(res, err.message);
    }
  },

  updateStatus: async (req, res) => {
    try {
      const changedById = req.user.userId;
      const order = await orderService.updateStatus(
        req.params.id,
        req.body.status,
        changedById,
        req.body.note || null
      );
      analyticsService.clearCache();
      return responseUtils.ok(res, order);
    } catch (err) {
      if (err.statusCode === 404) return responseUtils.notFound(res);
      return responseUtils.error(res, err.message);
    }
  },

  getDeliverySlots: async (req, res) => {
    try {
      const slots = await orderService.getDeliverySlots(req.query);
      return responseUtils.ok(res, slots);
    } catch (err) {
      return responseUtils.error(res, err.message);
    }
  },

  destroy: async (req, res) => {
    try {
      await orderService.destroyOrder(req.params.id);
      analyticsService.clearCache();
      return responseUtils.ok(res, { message: "Order deleted successfully" });
    } catch (err) {
      if (err.statusCode === 404) return responseUtils.notFound(res);
      return responseUtils.error(res, err.message);
    }
  },

  cancel: async (req, res) => {
    try {
      const order = await orderService.cancelUserOrder(req.params.id, req.user.userId);
      analyticsService.clearCache();
      return responseUtils.ok(res, order);
    } catch (err) {
      if (err.statusCode === 404) return responseUtils.notFound(res);
      if (err.statusCode === 400) return responseUtils.invalidated(res, { message: err.message });
      return responseUtils.error(res, err.message);
    }
  },
};

module.exports = orderController;

