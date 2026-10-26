import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { ClothingItemInput, ClothingSeason, ClothingStyle, ClothingStatus } from '../../models/clothing-item.model';
import { Wardrobe } from '../../services/wardrobe';
import { COLORS, SEASONS, STYLES } from '../../data/clothing-options';
import { MatChipsModule } from '@angular/material/chips';
import { Category } from '../../services/category';
import { Notification } from '../../../../services/notification';

@Component({
  selector: 'app-wardrobe-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatChipsModule,
  ],
  templateUrl: './wardrobe-form.html',
  styleUrl: './wardrobe-form.scss',
})
export class WardrobeForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly wardrobe = inject(Wardrobe);
  private readonly route = inject(ActivatedRoute);
  private readonly categoryService = inject(Category);
  private readonly notification = inject(Notification);

  readonly categories = this.categoryService.categories;
  readonly colors = COLORS;
  readonly seasons = SEASONS;
  readonly styles = STYLES;

  readonly imagePreview = signal<string | null>(null);
  readonly imageError = signal('');
  readonly saving = signal(false);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly saveError = signal('');

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    categoryId: ['', Validators.required],
    color: ['', Validators.required],
    seasons: this.fb.nonNullable.control<ClothingSeason[]>([], Validators.required),
    styles: this.fb.nonNullable.control<ClothingStyle[]>([], Validators.required),
    status: this.fb.nonNullable.control<ClothingStatus>('CLEAN'),
  });

  async onImageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    this.imageError.set('');
    this.imagePreview.set(null);

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      this.imageError.set('Selecciona una imagen JPG, PNG o WebP.');
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.imageError.set('La imagen no debe superar los 5 MB.');
      input.value = '';
      return;
    }

    try {
      const compressed = await this.compressImage(file);
      this.imagePreview.set(compressed);
    } catch {
      this.imageError.set('No fue posible procesar la imagen.');
    }

    input.value = '';
  }

  private compressImage(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const objectUrl = URL.createObjectURL(file);

      image.onload = () => {
        try {
          const maxDimension = 800;
          const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));

          const canvas = document.createElement('canvas');
          canvas.width = Math.round(image.width * scale);
          canvas.height = Math.round(image.height * scale);

          const context = canvas.getContext('2d');

          if (!context) {
            reject(new Error('Canvas no disponible'));
            return;
          }

          context.drawImage(image, 0, 0, canvas.width, canvas.height);

          resolve(canvas.toDataURL('image/webp', 0.7));
        } catch (error) {
          reject(error);
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };

      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Imagen inválida'));
      };

      image.src = objectUrl;
    });
  }

  async save(): Promise<void> {
    if (this.saving() || this.loading() || this.loadError()) return;
    this.saveError.set('');

    if (this.form.invalid || !this.imagePreview()) {
      this.form.markAllAsTouched();

      if (!this.imagePreview()) {
        this.imageError.set('Agrega una fotografía de la prenda.');
      }

      return;
    }

    this.saving.set(true);

    const values = this.form.getRawValue();

    const item: ClothingItemInput = {
      name: values.name.trim(),
      categoryId: values.categoryId,
      color: values.color,
      imageUrl: this.imagePreview()!,
      status: values.status,
      seasons: values.seasons,
      styles: values.styles,
    };

    try {
      if (this.isEditing()) {
        await this.wardrobe.updateItem(this.editingId()!, item);

        this.notification.success('Prenda actualizada correctamente.');
      } else {
        await this.wardrobe.addItem(item);

        this.notification.success('Prenda agregada a tu guardarropa.');
      }

      void this.router.navigate(['/wardrobe']);
    } catch (error) {
      this.notification.error('No fue posible guardar la prenda.');

      this.saveError.set(error instanceof Error ? error.message : 'Ocurrió un error inesperado.');
    } finally {
      this.saving.set(false);
    }
  }

  onChipSelectionChange(field: 'seasons' | 'styles', value: string, selected: boolean): void {
    if (field === 'seasons') {
      const control = this.form.controls.seasons;
      const season = value as ClothingSeason;
      control.setValue(selected ? [...new Set([...control.value, season])] : control.value.filter(item => item !== season));
      control.markAsTouched();
    } else {
      const control = this.form.controls.styles;
      const style = value as ClothingStyle;
      control.setValue(selected ? [...new Set([...control.value, style])] : control.value.filter(item => item !== style));
      control.markAsTouched();
    }
  }

  readonly editingId = signal<string | null>(null);
  readonly isEditing = computed(() => this.editingId() !== null);

  async ngOnInit(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    const id = this.route.snapshot.paramMap.get('id');
    this.editingId.set(id);
    try {
      const [, item] = await Promise.all([
        this.categoryService.loadFromApi(),
        id ? this.wardrobe.loadItemFromApi(id) : Promise.resolve(null),
      ]);
      if (item) {
        this.form.patchValue({
          name: item.name,
          categoryId: item.categoryId,
          color: item.color,
          seasons: [...item.seasons],
          styles: [...item.styles],
          status: item.status,
        });
        this.imagePreview.set(item.imageUrl);
      }
    } catch {
      this.loadError.set('No fue posible cargar los datos de la prenda. Intenta nuevamente.');
    } finally {
      this.loading.set(false);
    }
  }
}
