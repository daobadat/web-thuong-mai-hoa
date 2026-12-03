import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductApiService } from '../../core/services/product-api.service';
import { CategoryApiService } from '../../core/services/category-api.service';
import { OccasionApiService } from '../../core/services/occasion-api.service';
import { LangService } from '../../core/services/lang.service';

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-products.component.html',
  styleUrls: ['./admin-products.component.css']
})
export class AdminProductsComponent implements OnInit {
  products: any[] = [];
  showAdd = false;
  
  // Filter & Search
  activeTab: 'all' | 'sale' | 'low_stock' = 'all';
  searchKeyword = '';

  // Dropdown states
  showNewOccDropdown = false;
  showEditOccDropdown = false;

  // Edit Modal State
  showEditModal = false;
  isSavingEdit = false;
  editingProd: any = null;

  // Toast feedback
  toastMessage: string | null = null;
  private toastTimeout: any = null;

  newProd = {
    nameVi: '',
    nameKo: '',
    category: '',
    price: '',
    originalPrice: '',
    stock: '',
    img: '',
    occasions: [] as string[]
  };

  categoriesList: any[] = [];
  occasionsList: any[] = [];

  constructor(
    private productApi: ProductApiService,
    private categoryApi: CategoryApiService,
    private occasionApi: OccasionApiService,
    public langService: LangService
  ) {}

  get t() {
    return this.langService.t.admin.productsView;
  }

  get isKo(): boolean {
    return this.langService.currentLang() === 'ko';
  }

  getProductPrimaryName(p: any): string {
    return this.isKo ? (p.nameKo || p.nameVi) : (p.nameVi || p.nameKo);
  }

  getProductSecondaryName(p: any): string {
    return this.isKo ? (p.nameVi || '—') : (p.nameKo || '—');
  }

  getCatOptionName(c: any): string {
    return this.langService.getTranslationName(c.translations, c.name || c.slug);
  }

  getOccOptionName(occ: any): string {
    return this.langService.getTranslationName(occ.translations, occ.name || occ.slug);
  }

  ngOnInit() {
    this.loadCategories();
    this.loadOccasions();
    this.loadProducts();
  }

  loadOccasions() {
    this.occasionApi.getOccasions().subscribe({
      next: (res: any) => {
        this.occasionsList = res.data || [];
      }
    });
  }

  loadCategories() {
    this.categoryApi.getCategories().subscribe({
      next: (res: any) => {
        this.categoriesList = res.data || [];
        if (this.categoriesList.length > 0 && !this.newProd.category) {
          this.newProd.category = this.categoriesList[0].slug;
        }
      }
    });
  }

  loadProducts() {
    this.productApi.getProducts({ limit: 100 }).subscribe({
      next: (res) => {
        this.products = (res.data?.products || []).map((p: any) => ({
          ...p,
          nameVi: p.translations?.find((t: any) => t.language_code === 'vi')?.name || p.sku,
          nameKo: p.translations?.find((t: any) => t.language_code === 'ko')?.name || '',
          category: p.category?.slug || (this.categoriesList[0]?.slug || 'bo-hoa'),
          occasions: p.occasions?.map((o: any) => o.slug) || [],
          price: Number(p.base_price),
          originalPrice: p.original_price ? Number(p.original_price) : null,
          stock: p.stock_quantity,
          sold: 0,
          img: p.images?.[0]?.url || 'https://images.unsplash.com/photo-1680563094046-5d846e2c59d1?w=200&h=200&fit=crop',
          active: p.is_active !== false
        }));
      }
    });
  }

  get activeProductsCount() {
    return this.products.filter(p => p.active).length;
  }

  get saleProductsCount() {
    return this.products.filter(p => p.originalPrice && p.originalPrice > p.price).length;
  }

  get lowStockProductsCount() {
    return this.products.filter(p => p.stock <= 5).length;
  }

  get displayedProducts() {
    let list = this.products;

    if (this.activeTab === 'sale') {
      list = list.filter(p => p.originalPrice && p.originalPrice > p.price);
    } else if (this.activeTab === 'low_stock') {
      list = list.filter(p => p.stock <= 5);
    }

    if (this.searchKeyword.trim()) {
      const q = this.searchKeyword.toLowerCase().trim();
      list = list.filter(p => 
        (p.nameVi && p.nameVi.toLowerCase().includes(q)) ||
        (p.nameKo && p.nameKo.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q))
      );
    }

    return list;
  }

  getDiscountPercent(price: number, originalPrice: number | null | undefined): number {
    if (!originalPrice || originalPrice <= price) return 0;
    return Math.round(((originalPrice - price) / originalPrice) * 100);
  }

  toggleAdd() {
    this.showAdd = !this.showAdd;
  }

  toggleActive(id: number) {
    const p = this.products.find(x => x.id === id);
    if (p) {
      this.productApi.updateProduct(id, { is_active: !p.active }).subscribe({
        next: () => {
          p.active = !p.active;
          this.showToast(this.t.toastToggle(p.active, this.getProductPrimaryName(p)));
        }
      });
    }
  }

  // --- Modal Edit Logic ---
  openEditModal(p: any) {
    this.editingProd = {
      id: p.id,
      sku: p.sku,
      nameVi: p.nameVi || '',
      nameKo: p.nameKo || '',
      category: p.category || (this.categoriesList[0]?.slug || ''),
      price: p.price,
      originalPrice: p.originalPrice || '',
      stock: p.stock !== undefined ? p.stock : 0,
      img: p.img || '',
      occasions: p.occasions ? [...p.occasions] : [],
      active: p.active !== false
    };
    this.showEditModal = true;
    this.showEditOccDropdown = false;
  }

  closeEditModal() {
    this.showEditModal = false;
    this.editingProd = null;
    this.showEditOccDropdown = false;
  }

  toggleEditOccasion(slug: string) {
    if (!this.editingProd) return;
    if (this.editingProd.occasions.includes(slug)) {
      this.editingProd.occasions = this.editingProd.occasions.filter((s: string) => s !== slug);
    } else {
      this.editingProd.occasions.push(slug);
    }
  }

  toggleEditOccDropdown(event: Event) {
    event.stopPropagation();
    this.showEditOccDropdown = !this.showEditOccDropdown;
    this.showNewOccDropdown = false;
  }

  saveEditProduct() {
    if (!this.editingProd) return;
    if (!this.editingProd.nameVi?.trim()) {
      alert(this.t.alertMissingEdit);
      return;
    }
    if (!this.editingProd.price || Number(this.editingProd.price) <= 0) {
      alert(this.t.alertInvalidPrice);
      return;
    }

    const cat = this.categoriesList.find(c => c.slug === this.editingProd.category);
    const catId = cat ? cat.id : undefined;

    const occIds = this.editingProd.occasions.map((s: string) => {
      const occ = this.occasionsList.find(c => c.slug === s);
      return occ ? occ.id : null;
    }).filter((x: any) => x);

    const origPrice = this.editingProd.originalPrice && Number(this.editingProd.originalPrice) > 0 
      ? Number(this.editingProd.originalPrice) 
      : null;

    const payload: any = {
      base_price: Number(this.editingProd.price),
      original_price: origPrice,
      stock_quantity: this.editingProd.stock !== '' ? Number(this.editingProd.stock) : 0,
      is_active: this.editingProd.active,
      category_id: catId,
      occasion_ids: occIds,
      translations: [
        { language_code: 'vi', name: this.editingProd.nameVi.trim() },
        { language_code: 'ko', name: this.editingProd.nameKo?.trim() || '' }
      ],
      images: this.editingProd.img?.trim() ? [{ url: this.editingProd.img.trim(), is_primary: true }] : []
    };

    this.isSavingEdit = true;
    this.productApi.updateProduct(this.editingProd.id, payload).subscribe({
      next: () => {
        this.isSavingEdit = false;
        this.closeEditModal();
        this.loadProducts();
        this.showToast(this.t.toastUpdated);
      },
      error: (err) => {
        this.isSavingEdit = false;
        alert('Lỗi cập nhật sản phẩm: ' + (err.error?.message || err.message));
      }
    });
  }

  // Sale Modal state
  saleModalOpen = false;
  saleProduct: any = null;
  saleOriginalPrice: number | null = null;
  isSavingSale = false;

  openSaleModal(p: any) {
    this.saleProduct = p;
    this.saleOriginalPrice = p.originalPrice || Math.round(p.price * 1.25);
    this.saleModalOpen = true;
  }

  closeSaleModal() {
    this.saleModalOpen = false;
    this.saleProduct = null;
    this.saleOriginalPrice = null;
  }

  applyDiscountPreset(pct: number) {
    if (!this.saleProduct) return;
    this.saleOriginalPrice = Math.round(this.saleProduct.price / (1 - pct / 100));
  }

  saveSale() {
    if (!this.saleProduct) return;
    const p = this.saleProduct;
    const newOrig = (!this.saleOriginalPrice || this.saleOriginalPrice <= p.price) ? null : this.saleOriginalPrice;
    
    this.isSavingSale = true;
    this.productApi.updateProduct(p.id, { original_price: newOrig }).subscribe({
      next: () => {
        p.originalPrice = newOrig;
        this.isSavingSale = false;
        const pName = this.getProductPrimaryName(p);
        this.showToast(newOrig ? this.t.toastSaleSet(this.getDiscountPercent(p.price, newOrig), pName) : this.t.toastSaleRemoved(pName));
        this.closeSaleModal();
      },
      error: (err) => {
        this.isSavingSale = false;
        alert('Lỗi cập nhật giảm giá: ' + (err.error?.message || err.message));
      }
    });
  }

  removeSale() {
    if (!this.saleProduct) return;
    const p = this.saleProduct;
    this.isSavingSale = true;
    this.productApi.updateProduct(p.id, { original_price: null }).subscribe({
      next: () => {
        p.originalPrice = null;
        this.isSavingSale = false;
        this.showToast(this.t.toastSaleRemoved(this.getProductPrimaryName(p)));
        this.closeSaleModal();
      },
      error: (err) => {
        this.isSavingSale = false;
        alert('Lỗi: ' + (err.error?.message || err.message));
      }
    });
  }

  onImgError(e: Event) {
    (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1680563094046-5d846e2c59d1?w=200&h=200&fit=crop';
  }

  quickSetSale(p: any) {
    this.openSaleModal(p);
  }

  toggleNewProdOccasion(slug: string) {
    if (this.newProd.occasions.includes(slug)) {
      this.newProd.occasions = this.newProd.occasions.filter(s => s !== slug);
    } else {
      this.newProd.occasions.push(slug);
    }
  }

  toggleNewOccDropdown(event: Event) {
    event.stopPropagation();
    this.showNewOccDropdown = !this.showNewOccDropdown;
    this.showEditOccDropdown = false;
  }

  @HostListener('document:click')
  closeDropdowns() {
    this.showNewOccDropdown = false;
    this.showEditOccDropdown = false;
  }

  getOccasionNames(slugs: string[]): string {
    if (!slugs || slugs.length === 0) return this.t.selectOccasionsPlaceholder;
    const names = slugs.map(s => this.getOccasionDisplayName(s));
    if (names.length <= 2) return names.join(', ');
    return `${names.slice(0, 2).join(', ')} (+${names.length - 2})`;
  }

  getOccasionDisplayName(slug: string): string {
    const occ = this.occasionsList.find(o => o.slug === slug);
    return this.langService.getTranslationName(occ?.translations, occ?.name || slug);
  }

  getCategoryDisplayName(slug: string): string {
    const cat = this.categoriesList.find(c => c.slug === slug);
    return this.langService.getTranslationName(cat?.translations, cat?.name || slug);
  }

  showToast(msg: string) {
    this.toastMessage = msg;
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.toastMessage = null;
    }, 3500);
  }

  addProduct() {
    if (!this.newProd.nameVi || !this.newProd.price) {
      alert(this.t.alertMissingAdd);
      return;
    }
    
    const cat = this.categoriesList.find(c => c.slug === this.newProd.category);
    if (!cat) {
      alert(this.t.alertInvalidCat);
      return;
    }
    
    const payload = {
      sku: 'SKU-' + Date.now(),
      category_id: cat.id,
      occasion_ids: this.newProd.occasions.map((s: string) => {
        const occ = this.occasionsList.find(c => c.slug === s);
        return occ ? occ.id : null;
      }).filter((x: any) => x),
      base_price: Number(this.newProd.price),
      original_price: this.newProd.originalPrice && Number(this.newProd.originalPrice) > 0 ? Number(this.newProd.originalPrice) : null,
      stock_quantity: this.newProd.stock ? Number(this.newProd.stock) : 0,
      is_active: true,
      translations: [
        { language_code: 'vi', name: this.newProd.nameVi.trim() },
        { language_code: 'ko', name: this.newProd.nameKo.trim() }
      ],
      images: this.newProd.img ? [{ url: this.newProd.img.trim(), is_primary: true }] : []
    };
    
    this.productApi.createProduct(payload).subscribe({
      next: () => {
        this.showAdd = false;
        this.newProd = { nameVi: '', nameKo: '', category: this.categoriesList[0]?.slug || '', price: '', originalPrice: '', stock: '', img: '', occasions: [] };
        this.loadProducts();
        this.showToast(this.t.toastAdded);
      },
      error: (err) => alert(err.message)
    });
  }

  cancelAdd() {
    this.showAdd = false;
  }

  deleteProduct(id: number) {
    const p = this.products.find(x => x.id === id);
    const name = p ? `"${this.getProductPrimaryName(p)}"` : '';
    if (confirm(this.t.confirmDelete(name))) {
      this.productApi.deleteProduct(id).subscribe({
        next: () => {
          this.loadProducts();
          this.showToast(this.t.toastDeleted(name));
        },
        error: (err) => alert(err.message)
      });
    }
  }

  fmt(n: number) {
    return new Intl.NumberFormat('vi-VN').format(n || 0);
  }
}
