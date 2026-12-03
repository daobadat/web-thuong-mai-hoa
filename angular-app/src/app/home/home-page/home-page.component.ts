import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { LangService } from '../../core/services/lang.service';
import { CartService } from '../../core/services/cart.service';
import { ProductService } from '../../core/services/product.service';
import { OccasionKey, Product } from '../../core/models';

@Component({
  selector: 'app-home-page',
  templateUrl: './home-page.component.html',
  styleUrls: ['./home-page.component.css'],
  standalone: false
})
export class HomePageComponent implements OnInit, OnDestroy {
  langService = inject(LangService);
  cartService = inject(CartService);
  productService = inject(ProductService);
  router = inject(Router);

  get occasionKeys(): string[] {
    return this.productService.occasionKeys();
  }

  // Hero carousel state
  currentSlideIdx = 0;
  private timerRef: any = null;

  // Promo tiles — ảnh Unsplash thật, label tiếng Việt đủ dấu
  get promos() {
    const vi = this.langService.currentLang() === 'vi';
    return [
      {
        label: vi ? 'Hoa Sinh Nhật' : '생일 꽃',
        sub: vi ? 'Giao trong ngày' : '당일 배달',
        color: 'from-black/80 via-black/30 to-transparent',
        img: 'https://images.unsplash.com/photo-1525480034459-a614fcf3c4e3?w=640&h=640&fit=crop&auto=format',
        key: 'sinh-nhat',
      },
      {
        label: vi ? 'Hoa Khai Trương' : '개업 꽃',
        sub: vi ? 'Kệ hoa lớn' : '대형 화환',
        color: 'from-black/80 via-black/30 to-transparent',
        img: 'https://images.unsplash.com/photo-1760618511409-9d80f26e36f4?w=640&h=640&fit=crop&auto=format',
        key: 'khai-truong',
      },
      {
        label: vi ? 'SALE -30%' : '세일 -30%',
        sub: vi ? 'Hoa đặc biệt' : '특별 할인',
        color: 'from-black/80 via-black/30 to-transparent',
        img: 'https://images.unsplash.com/photo-1518709779341-56cf4535e94b?w=640&h=640&fit=crop&auto=format',
        key: 'sale',
      },
      {
        label: vi ? 'Hoa Cưới Hỏi' : '결혼 꽃',
        sub: vi ? 'Sang trọng · Tinh tế' : '우아하고 세련된',
        color: 'from-black/80 via-black/30 to-transparent',
        img: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?w=640&h=640&fit=crop&auto=format',
        key: 'cuoi-hoi',
      },
    ];
  }

  get slides() {
    return this.langService.t.heroSlides;
  }

  get currentSlide() {
    return this.slides[this.currentSlideIdx];
  }

  get saleProducts() {
    return this.productService.products().filter(p => !!p.originalPrice);
  }

  get popularProducts() {
    return this.productService.products().filter(p => p.isPopular);
  }

  get newProducts() {
    const allProducts = this.productService.products();
    let newOnes = allProducts.filter(p => p.isNew);
    if (newOnes.length === 0) {
      // Fallback: show the 10 most recently created products
      newOnes = [...allProducts].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 10);
    } else {
      newOnes = [...newOnes].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return newOnes;
  }

  get occasionSections() {
    return this.occasionKeys.map((k, i) => ({
      key: k,
      title: this.productService.getOccasionName(k, this.langService.currentLang()),
      sub: this.langService.currentLang() === 'vi'
        ? `— Dành cho dịp ${this.productService.getOccasionName(k, 'vi').toLowerCase()}`
        : `— ${this.productService.getOccasionName(k, 'ko')} 선물`,
      products: this.productService.products().filter(p => p.occasions.includes(k)),
      bgClass: i % 2 === 0 ? 'bg-[#F4EDE3]' : 'bg-[#FBF6EF]',
    }));
  }

  ngOnInit() {
    this.startAutoSlide();
  }

  ngOnDestroy() {
    this.stopAutoSlide();
  }

  startAutoSlide() {
    this.timerRef = setInterval(() => this.nextSlide(), 5000);
  }

  stopAutoSlide() {
    if (this.timerRef) {
      clearInterval(this.timerRef);
      this.timerRef = null;
    }
  }

  resetAutoSlide() {
    this.stopAutoSlide();
    this.startAutoSlide();
  }

  nextSlide() {
    this.currentSlideIdx = (this.currentSlideIdx + 1) % this.slides.length;
  }

  prevSlide() {
    this.currentSlideIdx = (this.currentSlideIdx - 1 + this.slides.length) % this.slides.length;
  }

  goToSlide(index: number) {
    this.currentSlideIdx = index;
    this.resetAutoSlide();
  }

  onPrev() {
    this.prevSlide();
    this.resetAutoSlide();
  }

  onNext() {
    this.nextSlide();
    this.resetAutoSlide();
  }

  filterOccasion(key: string) {
    this.productService.selectedOccasion.set(key);
    this.router.navigate(['/shop']);
  }

  getOccasionLabel(key: string) {
    return this.productService.getOccasionName(key, this.langService.currentLang());
  }

  getOccasionIcon(key: string) {
    return this.productService.getOccasionIcon(key);
  }

  discountPct(p: Product): number {
    return p.originalPrice ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;
  }

  formatPrice(n: number): string {
    return new Intl.NumberFormat('vi-VN').format(n);
  }

  getProductName(p: Product): string {
    return this.langService.currentLang() === 'ko' ? (p.nameKo || p.nameVi) : (p.nameVi || p.nameKo);
  }
}
