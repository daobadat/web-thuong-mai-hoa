import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, OnChanges, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LangService } from '../../core/services/lang.service';
import { ApiService } from '../../core/services/api.service';
import { Subscription, interval } from 'rxjs';

@Component({
  selector: 'app-qr-payment',
  templateUrl: './qr-payment.component.html',
  styleUrls: ['./qr-payment.component.css'],
  standalone: true,
  imports: [CommonModule]
})
export class QrPaymentComponent implements OnInit, OnDestroy, OnChanges {
  @Input() qrUrl!: string;
  @Input() orderNumber!: string;
  @Input() amount!: number;
  @Input() expiresAt?: string | null;
  @Input() publicPoll = false;

  @Output() paymentSuccess = new EventEmitter<void>();
  @Output() paymentExpired = new EventEmitter<void>();

  langService = inject(LangService);
  apiService = inject(ApiService);

  private pollSubscription?: Subscription;
  private countdownSubscription?: Subscription;
  isExpired = false;
  checking = false;
  copied = false;
  remainingText = '';

  get vi(): boolean {
    return this.langService.currentLang() === 'vi';
  }

  get transferContent(): string {
    return `KFLOWER ${this.orderNumber || ''}`.trim();
  }

  ngOnInit() {
    this.startCountdown();
    this.startPolling();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['orderNumber'] || changes['expiresAt']) {
      this.isExpired = false;
      this.startCountdown();
      if (this.orderNumber && !this.pollSubscription) {
        this.startPolling();
      }
    }
  }

  ngOnDestroy() {
    this.stopPolling();
    this.stopCountdown();
  }

  formatPrice(n: number): string {
    return new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0));
  }

  copyTransferContent() {
    if (!this.orderNumber) return;
    navigator.clipboard?.writeText(this.transferContent).then(() => {
      this.copied = true;
      setTimeout(() => { this.copied = false; }, 2000);
    }).catch(() => {});
  }

  checkNow() {
    this.checkPaymentStatus(true);
  }

  private startPolling() {
    this.stopPolling();
    if (!this.orderNumber || this.isExpired) return;
    this.pollSubscription = interval(3000).subscribe(() => {
      this.checkPaymentStatus(false);
    });
  }

  private stopPolling() {
    if (this.pollSubscription) {
      this.pollSubscription.unsubscribe();
      this.pollSubscription = undefined;
    }
  }

  private startCountdown() {
    this.stopCountdown();
    if (!this.expiresAt) {
      this.remainingText = '';
      return;
    }
    const update = () => {
      const diffMs = new Date(this.expiresAt!).getTime() - Date.now();
      if (isNaN(diffMs)) {
        this.remainingText = '';
        return;
      }
      if (diffMs <= 0) {
        this.remainingText = '00:00';
        if (!this.isExpired) {
          this.isExpired = true;
          this.stopPolling();
          this.stopCountdown();
          this.paymentExpired.emit();
        }
        return;
      }
      const totalSec = Math.floor(diffMs / 1000);
      const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
      const secs = String(totalSec % 60).padStart(2, '0');
      this.remainingText = `${mins}:${secs}`;
    };
    update();
    this.countdownSubscription = interval(1000).subscribe(update);
  }

  private stopCountdown() {
    if (this.countdownSubscription) {
      this.countdownSubscription.unsubscribe();
      this.countdownSubscription = undefined;
    }
  }

  private checkPaymentStatus(manual: boolean) {
    if (!this.orderNumber || this.isExpired) return;
    if (manual) this.checking = true;

    const endpoint = this.publicPoll
      ? `/orders/track/${encodeURIComponent(this.orderNumber)}`
      : `/payments/status/${encodeURIComponent(this.orderNumber)}`;

    this.apiService.get<{ success: boolean; data: { payment_status: string; status: string; is_payment_expired?: boolean } }>(endpoint)
      .subscribe({
        next: (res) => {
          this.checking = false;
          const data = res?.data;
          if (!data) return;
          if (data.payment_status === 'paid') {
            this.stopPolling();
            this.stopCountdown();
            this.paymentSuccess.emit();
          } else if (data.payment_status === 'expired' || data.is_payment_expired || data.status === 'cancelled') {
            this.isExpired = true;
            this.stopPolling();
            this.stopCountdown();
            this.paymentExpired.emit();
          }
        },
        error: (err) => {
          this.checking = false;
          console.error('Lỗi khi kiểm tra trạng thái thanh toán:', err);
        }
      });
  }
}
