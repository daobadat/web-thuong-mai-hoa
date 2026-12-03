import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CategoryApiService } from '../../core/services/category-api.service';
import { LangService } from '../../core/services/lang.service';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-categories.component.html',
  styleUrls: ['./admin-categories.component.css']
})
export class AdminCategoriesComponent implements OnInit {
  categories: any[] = [];
  editId: any = null;
  showAdd = false;

  newCategory = {
    nameVi: '',
    nameKo: '',
    slug: '',
    display_order: 0,
    is_active: true
  };

  constructor(
    private categoryApi: CategoryApiService,
    public langService: LangService
  ) {}

  get t() {
    return this.langService.t.admin.categoriesView;
  }

  get isKo(): boolean {
    return this.langService.currentLang() === 'ko';
  }

  ngOnInit() {
    this.loadCategories();
  }

  loadCategories() {
    this.categoryApi.getCategories().subscribe({
      next: (res: any) => {
        this.categories = (res.data || []).map((c: any) => ({
          ...c,
          nameVi: this.langService.getTranslationValue(c.translations, 'vi') || c.name || '',
          nameKo: this.langService.getTranslationValue(c.translations, 'ko') || ''
        }));
      },
      error: (err) => console.error(err)
    });
  }

  getCategoryPrimaryName(c: any): string {
    return this.langService.getTranslationName(c.translations, c.nameVi || c.name || c.slug);
  }

  getCategorySecondaryName(c: any): string {
    if (this.isKo) return c.nameVi || '';
    return c.nameKo || '';
  }

  get activeCount() {
    return this.categories.filter(c => c.is_active).length;
  }

  toggleAdd() {
    this.showAdd = !this.showAdd;
  }

  toggleActive(id: any) {
    const c = this.categories.find(x => x.id === id);
    if (c) {
      this.categoryApi.updateCategory(id, { is_active: !c.is_active }).subscribe({
        next: () => {
          c.is_active = !c.is_active;
        }
      });
    }
  }

  setEditId(id: any) {
    this.editId = this.editId === id ? null : id;
  }

  saveEditField(id: any, field: 'nameVi' | 'nameKo' | 'slug', value: string) {
    const c = this.categories.find((x: any) => x.id === id);
    if (!c) return;

    const trimmed = value.trim();
    const payload: any = {};
    if (field === 'nameVi') {
      c.nameVi = trimmed;
      payload.translations = [{ language_code: 'vi', name: trimmed }];
    } else if (field === 'nameKo') {
      c.nameKo = trimmed;
      payload.translations = [{ language_code: 'ko', name: trimmed }];
    } else if (field === 'slug') {
      c.slug = trimmed;
      payload.slug = trimmed;
    }

    this.categoryApi.updateCategory(id, payload).subscribe({
      next: (res: any) => {
        if (res?.data?.translations) {
          c.translations = res.data.translations;
        }
      }
    });
  }

  addCategory() {
    if (!this.newCategory.nameVi.trim() || !this.newCategory.slug.trim()) return;

    const translations: Array<{ language_code: string; name: string }> = [
      { language_code: 'vi', name: this.newCategory.nameVi.trim() }
    ];
    if (this.newCategory.nameKo.trim()) {
      translations.push({ language_code: 'ko', name: this.newCategory.nameKo.trim() });
    }

    const payload = {
      slug: this.newCategory.slug.trim(),
      display_order: this.newCategory.display_order,
      is_active: this.newCategory.is_active,
      translations
    };

    this.categoryApi.createCategory(payload).subscribe({
      next: () => {
        this.showAdd = false;
        this.newCategory = { nameVi: '', nameKo: '', slug: '', display_order: 0, is_active: true };
        this.loadCategories();
      },
      error: (err) => alert(err.message || this.t.errorAdd)
    });
  }

  cancelAdd() {
    this.showAdd = false;
  }

  deleteCategory(id: any) {
    if (confirm(this.t.confirmDelete)) {
      this.categoryApi.deleteCategory(id).subscribe({
        next: () => this.loadCategories(),
        error: (err) => alert(err.message)
      });
    }
  }
}
