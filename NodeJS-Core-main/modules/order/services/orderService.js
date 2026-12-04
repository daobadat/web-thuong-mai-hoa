const { Order, OrderItem, OrderStatusHistory, Cart, CartItem, Product, ProductTranslation, ProductImage, ProductVariant, Coupon, User, DeliveryTimeSlot, sequelize } = require("models");
const notificationService = require("modules/notification/services/notificationService");
const paymentService = require("modules/payment/services/paymentService");
const emailUtils = require("utils/emailUtils");
const logger = require("utils/logger");

function attachPaymentInfo(order) {
  if (!order) return order;
  const isExpired = Boolean(
    order.expires_at &&
    new Date() > new Date(order.expires_at) &&
    order.payment_status !== "paid"
  );
  const setField = (key, val) => {
    if (typeof order.setDataValue === "function") {
      order.setDataValue(key, val);
    } else {
      order[key] = val;
    }
  };

  setField("is_payment_expired", isExpired);

  if (
    order.payment_method === "bank_transfer" &&
    order.payment_status !== "paid" &&
    order.status !== "cancelled" &&
    !isExpired
  ) {
    try {
      const qrAmount = Math.round(Number(order.total_amount) || 0);
      const qrUrl = paymentService.buildVietQrUrl(order.order_number, qrAmount);
      setField("qrUrl", qrUrl);
    } catch (e) {
      logger.warn("[Order] Không tạo được VietQR URL:", e.message);
    }
  }
  return order;
}

const orderService = {
  checkout: async (userId, data) => {
    const transaction = await sequelize.transaction();
    let order;
    let orderNumber;
    let total_amount;

    try {
      let cart = await Cart.findOne({
        where: { user_id: userId },
        include: [
          {
            model: CartItem,
            as: "items",
            include: [
              {
                model: Product,
                as: "product",
                include: [{ model: ProductTranslation, as: "translations" }],
              },
              { model: ProductVariant, as: "variant" },
            ],
          },
        ],
        transaction,
      });

      if (!cart || !cart.items || cart.items.length === 0) {
        // Fallback: nếu giỏ hàng trong DB trống nhưng payload có gửi items từ frontend (do reset DB hoặc đồng bộ lại)
        if (data.items && Array.isArray(data.items) && data.items.length > 0) {
          let userCart = cart;
          if (!userCart) {
            userCart = await Cart.create({ user_id: userId }, { transaction });
          }
          for (const it of data.items) {
            const pid = it.product_id || it.id;
            if (pid) {
              await CartItem.create(
                {
                  cart_id: userCart.id,
                  product_id: pid,
                  variant_id: it.variant_id || null,
                  quantity: it.quantity || it.qty || 1,
                },
                { transaction }
              );
            }
          }
          cart = await Cart.findOne({
            where: { id: userCart.id },
            include: [
              {
                model: CartItem,
                as: "items",
                include: [
                  {
                    model: Product,
                    as: "product",
                    include: [{ model: ProductTranslation, as: "translations" }],
                  },
                  { model: ProductVariant, as: "variant" },
                ],
              },
            ],
            transaction,
          });
        }
      }

      if (!cart || !cart.items || cart.items.length === 0) {
        const error = new Error("Giỏ hàng đang trống. Vui lòng chọn hoa vào giỏ trước khi thanh toán!");
        error.statusCode = 400;
        throw error;
      }

      let subtotal = 0;
      const orderItemsData = [];

      for (let item of cart.items) {
        const product = item.product;
        if (!product || !product.is_active) {
          const error = new Error(`Product ${item.product_id} is no longer available`);
          error.statusCode = 400;
          throw error;
        }

        let unitPrice = parseFloat(product.base_price);
        if (item.variant) {
          unitPrice += parseFloat(item.variant.price_modifier || 0);
        }

        const itemSubtotal = unitPrice * item.quantity;
        subtotal += itemSubtotal;

        const translation =
          product.translations && product.translations.length > 0
            ? product.translations[0].name
            : product.sku;

        orderItemsData.push({
          product_id: product.id,
          variant_id: item.variant_id || null,
          product_name_snapshot: translation,
          quantity: item.quantity,
          unit_price: unitPrice,
          subtotal: itemSubtotal,
        });
      }

      // Áp dụng coupon nếu có (không tin discount_amount hay shipping_fee từ client)
      let discount_amount = 0;
      let coupon_id = null;

      if (data.coupon_code) {
        const coupon = await Coupon.findOne({
          where: { code: data.coupon_code, is_active: true },
          transaction,
        });

        if (coupon) {
          const now = new Date();
          const validStart = !coupon.valid_from || now >= new Date(coupon.valid_from);
          const validEnd = !coupon.valid_to || now <= new Date(coupon.valid_to);
          const validMinOrder = !coupon.min_order_amount || subtotal >= parseFloat(coupon.min_order_amount);
          const validUsage = !coupon.usage_limit || coupon.used_count < coupon.usage_limit;

          if (validStart && validEnd && validMinOrder && validUsage) {
            coupon_id = coupon.id;
            if (coupon.discount_type === "percentage") {
              discount_amount = (subtotal * parseFloat(coupon.discount_value)) / 100;
              if (coupon.max_discount_amount) {
                discount_amount = Math.min(discount_amount, parseFloat(coupon.max_discount_amount));
              }
            } else {
              discount_amount = parseFloat(coupon.discount_value);
            }
            discount_amount = Math.min(discount_amount, subtotal);

            // Tăng used_count
            await coupon.update({ used_count: coupon.used_count + 1 }, { transaction });
          }
        }
      }

      const shipping_fee = subtotal >= 800000 ? 0 : 35000;
      total_amount = Math.max(0, subtotal + shipping_fee - discount_amount);

      const paymentMethod = data.payment_method || "bank_transfer";
      const isCod = paymentMethod === "cod";

      orderNumber = `FLW-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

      // COD không cần expires_at vì KH trả tiền khi nhận — không timeout
      let expiresAt = null;
      if (!isCod) {
        const orderTtl = parseInt(process.env.ORDER_TTL_MINUTES || "15");
        expiresAt = new Date(Date.now() + orderTtl * 60 * 1000);
      }

      order = await Order.create(
        {
          order_number: orderNumber,
          user_id: userId,
          coupon_id,
          // COD: xác nhận ngay, chờ thu tiền khi giao
          // Bank transfer: pending cho đến khi nhận được tiền
          status: isCod ? "confirmed" : "pending",
          payment_status: isCod ? "pending" : "unpaid",
          subtotal,
          discount_amount,
          shipping_fee,
          total_amount,
          currency: "VND",
          delivery_type: data.delivery_type || "standard",
          scheduled_delivery_at: data.scheduled_delivery_at || data.delivery_date || null,
          recipient_name: data.recipient_name,
          recipient_phone: data.recipient_phone,
          recipient_kakao: data.recipient_kakao || null,
          delivery_address: data.delivery_address,
          payment_method: paymentMethod,
          card_message: data.card_message || null,
          notes: data.notes || null,
          expires_at: expiresAt,
        },
        { transaction }
      );

      for (let itemData of orderItemsData) {
        await OrderItem.create({ order_id: order.id, ...itemData }, { transaction });
      }

      // Ghi lịch sử trạng thái đầu tiên
      await OrderStatusHistory.create(
        {
          order_id: order.id,
          status: isCod ? "confirmed" : "pending",
          changed_by: userId,
          note: isCod ? "COD order placed - confirmed immediately" : "Order placed, awaiting payment",
        },
        { transaction }
      );

      // Xóa giỏ hàng
      await CartItem.destroy({ where: { cart_id: cart.id }, transaction });

      await transaction.commit();
    } catch (err) {
      if (transaction && !transaction.finished) {
        try {
          await transaction.rollback();
        } catch (_) { }
      }
      throw err;
    }

    // Các tác vụ sau khi commit thành công (không để lỗi ở đây làm ảnh hưởng đến đơn hàng đã lưu)
    try {
      await notificationService.create(
        userId,
        "order_update",
        "Đặt hàng thành công",
        `Đơn hàng #${orderNumber} đã được đặt thành công. Tổng tiền: ${total_amount.toLocaleString()} VND`
      );
    } catch (_) { }

    let responseData;
    try {
      const createdOrder = await orderService.getOrderById(order.id);
      responseData = createdOrder ? createdOrder.toJSON() : order.toJSON();
    } catch (e) {
      responseData = order.toJSON ? order.toJSON() : order;
    }

    if (data.payment_method === "bank_transfer") {
      try {
        responseData.qrUrl = paymentService.buildVietQrUrl(orderNumber, total_amount);
      } catch (e) {
        logger.warn("[Checkout] Không tạo được VietQR URL:", e.message);
      }
    }

    // Gửi email xác nhận đơn hàng (nếu có email)
    try {
      let customerEmail = data.customer_email || null;
      if (!customerEmail && userId) {
        const u = await User.findByPk(userId, { attributes: ["email"] });
        if (u) customerEmail = u.email;
      }
      if (customerEmail && emailUtils.sendOrderConfirmation) {
        emailUtils.sendOrderConfirmation(customerEmail, responseData).catch(() => { });
      }
    } catch (_) { }

    return responseData;
  },

  listUserOrders: async (userId, query = {}) => {
    const page = parseInt(query.page) || 1;
    const limit = parseInt(query.limit) || 20;
    const offset = (page - 1) * limit;

    const whereClause = { user_id: userId };
    if (query.status && query.status !== "all") whereClause.status = query.status;

    const { count, rows } = await Order.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: OrderItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
              include: [
                { model: ProductTranslation, as: "translations" },
                { model: ProductImage, as: "images" },
              ],
            },
          ],
        },
        {
          model: OrderStatusHistory,
          as: "statusHistory",
        },
      ],
      order: [
        ["created_at", "DESC"],
        [{ model: OrderStatusHistory, as: "statusHistory" }, "created_at", "ASC"],
      ],
      limit,
      offset,
      distinct: true,
    });

    rows.forEach(attachPaymentInfo);

    return {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
      orders: rows,
    };
  },

  trackOrder: async (keyword) => {
    if (!keyword) return null;
    const cleanKw = String(keyword).trim().replace(/^#/, "");
    const { Op } = require("sequelize");

    const order = await Order.findOne({
      where: {
        [Op.or]: [
          { order_number: cleanKw },
          { order_number: `#${cleanKw}` },
          { id: cleanKw },
          { recipient_phone: cleanKw },
        ],
      },
      include: [
        {
          model: OrderItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
              include: [
                { model: ProductTranslation, as: "translations" },
                { model: ProductImage, as: "images" },
              ],
            },
          ],
        },
        {
          model: OrderStatusHistory,
          as: "statusHistory",
        },
      ],
      order: [
        [{ model: OrderStatusHistory, as: "statusHistory" }, "created_at", "ASC"],
      ],
    });
    return attachPaymentInfo(order);
  },

  listAllOrders: async (query = {}) => {
    const page = parseInt(query.page) || 1;
    const limit = parseInt(query.limit) || 10;
    const offset = (page - 1) * limit;

    const whereClause = {};
    if (query.status) whereClause.status = query.status;

    const { count, rows } = await Order.findAndCountAll({
      where: whereClause,
      include: [
        { model: OrderItem, as: "items" },
        { model: User, as: "user", attributes: ["id", "full_name", "email", "phone"] },
      ],
      order: [["created_at", "DESC"]],
      limit,
      offset,
    });

    return {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
      orders: rows,
    };
  },

  getDeliverySlots: async (query = {}) => {
    const whereClause = {};
    if (query.date) {
      whereClause.delivery_date = query.date;
    }
    return await DeliveryTimeSlot.findAll({
      where: whereClause,
      order: [["delivery_date", "ASC"], ["slot_start", "ASC"]],
    });
  },

  getOrderById: async (orderId, userId = null) => {
    const whereClause = { id: orderId };
    if (userId) whereClause.user_id = userId;

    const order = await Order.findOne({
      where: whereClause,
      include: [
        {
          model: OrderItem,
          as: "items",
          include: [{ model: Product, as: "product" }],
        },
        { model: OrderStatusHistory, as: "statusHistory" },
      ],
    });
    return attachPaymentInfo(order);
  },

  cancelUserOrder: async (orderId, userId) => {
    const transaction = await sequelize.transaction();
    try {
      const order = await Order.findOne({
        where: { id: orderId, user_id: userId },
        transaction,
        lock: true,
      });
      if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
      }
      if (order.payment_status === "paid") {
        const error = new Error("Đơn hàng đã thanh toán không thể tự hủy");
        error.statusCode = 400;
        throw error;
      }
      if (order.status !== "pending") {
        const error = new Error("Chỉ có thể hủy đơn hàng đang ở trạng thái chờ xác nhận");
        error.statusCode = 400;
        throw error;
      }

      order.status = "cancelled";
      order.payment_status = "failed";
      await order.save({ transaction });

      await OrderStatusHistory.create(
        {
          order_id: order.id,
          status: "cancelled",
          changed_by: userId,
          note: "Customer cancelled unpaid order",
        },
        { transaction }
      );

      // Hoàn lại lượt dùng mã giảm giá nếu có
      if (order.coupon_id) {
        const coupon = await Coupon.findByPk(order.coupon_id, { transaction, lock: true });
        if (coupon && coupon.used_count > 0) {
          await coupon.update({ used_count: coupon.used_count - 1 }, { transaction });
        }
      }

      await transaction.commit();
      return orderService.getOrderById(order.id, userId);
    } catch (err) {
      if (transaction && !transaction.finished) {
        try {
          await transaction.rollback();
        } catch (_) { }
      }
      throw err;
    }
  },

  updateStatus: async (orderId, status, changedById, note = null) => {
    const order = await Order.findByPk(orderId);
    if (!order) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      throw error;
    }

    // Map các alias phổ biến sang ENUM hợp lệ của DB MySQL
    const STATUS_MAP = {
      shipping: "out_for_delivery",
      delivering: "out_for_delivery",
      preparing: "processing",
      new: "pending",
      done: "delivered",
    };
    const targetStatus = STATUS_MAP[status] || status;

    const previousStatus = order.status;
    order.status = targetStatus;
    await order.save();

    // Ghi lịch sử trạng thái
    await OrderStatusHistory.create({
      order_id: orderId,
      status: targetStatus,
      changed_by: changedById,
      note: note || `Status changed from ${previousStatus} to ${targetStatus}`,
    });

    // Thông báo cho user
    try {
      const statusMessages = {
        confirmed: "Đơn hàng của bạn đã được xác nhận",
        processing: "Đơn hàng đang được chuẩn bị",
        ready_for_delivery: "Đơn hàng sẵn sàng giao",
        out_for_delivery: "Đơn hàng đang được giao đến bạn",
        delivered: "Đơn hàng đã được giao thành công",
        cancelled: "Đơn hàng của bạn đã bị hủy",
        refunded: "Đơn hàng đã được hoàn tiền",
      };

      if (statusMessages[targetStatus]) {
        await notificationService.create(
          order.user_id,
          "order_update",
          `Cập nhật đơn hàng #${order.order_number}`,
          statusMessages[targetStatus]
        );
      }
    } catch (_) { }

    return orderService.getOrderById(orderId);
  },

  destroyOrder: async (orderId) => {
    const order = await Order.findByPk(orderId);
    if (!order) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      throw error;
    }
    await OrderItem.destroy({ where: { order_id: orderId } });
    await OrderStatusHistory.destroy({ where: { order_id: orderId } });
    await order.destroy();
    return true;
  },
};

module.exports = orderService;


