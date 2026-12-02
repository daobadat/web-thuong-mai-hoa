import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { LangService } from '../../core/services/lang.service';
import { OrderApiService } from '../../core/services/order-api.service';
import { AuthApiService } from '../../core/services/auth-api.service';

@Component({
  selector: 'app-order-tracking-page',
  templateUrl: './order-tracking-page.component.html',
  styleUrls: ['./order-tracking-page.component.css'],
  standalone: false
})
export class OrderTrackingPageComponent implements OnInit {
  langService = inject(LangService);
  authApi = inject(AuthApiService);
  private orderApi = inject(OrderApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  orderCode = '';
  order: any = null;
  loading = false;
  hasSearched = false;
  notFound = false;
  actionLoading = false;
  actionError = '';

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      const code = params['code'] || params['orderId'];
      if (code) {
        this.orderCode = code;
        this.searchOrder();
      }
    });
  }

  searchOrder() {
    if (!this.orderCode || !this.orderCode.trim()) return;
    this.loading = true;
    this.hasSearched = true;
    this.notFound = false;
    this.actionError = '';
    this.order = null;

    this.orderApi.trackOrder(this.orderCode.trim()).subscribe({
      next: (res: any) => {
        this.loading = false;
        this.order = res.data || res;
        this.notFound = !this.order;
      },
      error: () => {
        this.loading = false;
        this.notFound = true;
      }
    });
  }

  isUnpaidOnlineOrder(order: any): boolean {
    return this.orderApi.isUnpaidOnlineOrder(order);
  }

  isPaymentExpired(order: any): boolean {
    return this.orderApi.isPaymentExpired(order);
  }

  getPaymentMethodName(method: string): string {
    const isVi = this.langService.currentLang() === 'vi';
    switch (method) {
      case 'bank_transfer': return isVi ? 'Chuyển khoản VietQR' : '계좌이체 (VietQR)';
      case 'momo': return 'Ví MoMo';
      case 'vnpay':
      case 'zalopay': return 'VNPay';
      case 'cod': return isVi ? 'Thanh toán khi nhận (COD)' : '착불 (COD)';
      default: return method || (isVi ? 'Chuyển khoản' : '계좌이체');
    }
  }

  getPaymentStatusLabel(order: any): string {
    const isVi = this.langService.currentLang() === 'vi';
    if (!order) return '';
    if (order.payment_status === 'paid') {
      return isVi ? '✓ Đã thanh toán' : '✓ 결제완료';
    }
    if (order.status === 'cancelled') {
      return isVi ? '✕ Đã hủy / Chưa thanh toán' : '✕ 취소됨';
    }
    if (order.payment_method === 'cod') {
      return isVi ? '💵 Thanh toán khi nhận hàng (COD)' : '💵 착불 결제 (COD)';
    }
    if (this.isPaymentExpired(order)) {
      return isVi ? '⌛ Hết hạn thanh toán' : '⌛ 결제 시간 만료';
    }
    const methodName = this.getPaymentMethodName(order.payment_method);
    return isVi ? `⏳ Chờ thanh toán (${methodName})` : `⏳ 결제 대기 (${methodName})`;
  }

  payWithGateway(order: any) {
    if (!order) return;
    const isVi = this.langService.currentLang() === 'vi';
    if (!this.authApi.isLoggedIn()) {
      this.router.navigate(['/auth/login']);
      return;
    }

    this.actionLoading = true;
    this.actionError = '';

    this.orderApi.initiateGatewayPayment(order).subscribe({
      next: (res: any) => {
        this.actionLoading = false;
        if (res?.payUrl) {
          window.location.href = res.payUrl;
        } else {
          this.actionError = isVi ? 'Không lấy được liên kết thanh toán. Vui lòng thử lại!' : '결제 링크를 가져올 수 없습니다.';
        }
      },
      error: (err) => {
        this.actionLoading = false;
        this.actionError = err?.error?.message || (isVi ? 'Lỗi kết nối cổng thanh toán, vui lòng thử lại!' : '결제 연결 오류가 발생했습니다.');
      }
    });
  }

  cancelOrder(order: any) {
    if (!order || order.status !== 'pending' || order.payment_status === 'paid') return;
    const isVi = this.langService.currentLang() === 'vi';
    if (!this.authApi.isLoggedIn()) {
      this.router.navigate(['/auth/login']);
      return;
    }
    const confirmed = window.confirm(
      isVi
        ? `Bạn chắc chắn muốn hủy đơn #${order.order_number}? Nếu đơn có dùng mã giảm giá, lượt dùng mã sẽ được hoàn lại.`
        : `주문 #${order.order_number}을(를) 취소하시겠습니까?`
    );
    if (!confirmed) return;

    this.actionLoading = true;
    this.actionError = '';
    this.orderApi.cancelOrder(order.id).subscribe({
      next: () => {
        this.actionLoading = false;
        this.searchOrder();
      },
      error: (err) => {
        this.actionLoading = false;
        this.actionError = err?.error?.data?.message || err?.error?.message || (isVi ? 'Không thể hủy đơn hàng này.' : '주문을 취소할 수 없습니다.');
      }
    });
  }

  onPaymentSuccess() {
    this.searchOrder();
  }

  onPaymentExpired() {
    if (this.order) {
      this.order = { ...this.order, is_payment_expired: true };
    }
  }

  getOrderStep(status: string): number {
    switch (status) {
      case 'pending': return 1;
      case 'confirmed':
      case 'processing': return 2;
      case 'ready_for_delivery':
      case 'out_for_delivery':
      case 'shipping': return 3;
      case 'delivered': return 4;
      case 'cancelled': return 0;
      default: return 1;
    }
  }

  getStatusLabel(status: string): string {
    const isVi = this.langService.currentLang() === 'vi';
    switch (status) {
      case 'pending': return isVi ? 'Chờ xác nhận' : '접수 대기';
      case 'confirmed': return isVi ? 'Đã xác nhận' : '주문 확인';
      case 'processing': return isVi ? 'Đang chuẩn bị & cắm hoa' : '꽃 제작 중';
      case 'ready_for_delivery': return isVi ? 'Sẵn sàng giao' : '배송 준비';
      case 'out_for_delivery':
      case 'shipping': return isVi ? 'Đang giao hoa' : '배송 중';
      case 'delivered': return isVi ? 'Giao thành công' : '배송 완료';
      case 'cancelled': return isVi ? 'Đã hủy' : '주문 취소';
      default: return status;
    }
  }

  getDeliveryDate(order: any): string {
    const raw = order?.scheduled_delivery_at || order?.delivery_date;
    if (!raw) return this.langService.currentLang() === 'vi' ? 'Giao nhanh 2 - 4h' : '빠른 배송 (2~4시간)';
    try {
      const d = new Date(raw);
      return d.toLocaleDateString('vi-VN', { weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric' });
    } catch (_) {
      return String(raw);
    }
  }

  formatPrice(n: any): string {
    return new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0));
  }
}
