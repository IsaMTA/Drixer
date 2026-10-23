import { Component, inject, signal } from '@angular/core';

import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';

import { HttpErrorResponse } from '@angular/common/http';

import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';

import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { Category } from '../../services/category';
import { Wardrobe } from '../../services/wardrobe';

import {
  ClothingCategory,
  ClothingType,
  CLOTHING_TYPES,
} from '../../models/clothing-category.model';

import { normalizeCategoryName } from '../../utils/category.utils';

import { getStorageErrorMessage } from '../../../../utils/storage-error.utils';

export interface CategoryDialogData {
  category?: ClothingCategory;
}

export interface CategoryDialogResult {
  action: 'created' | 'updated';
}

@Component({
  selector: 'app-category-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './category-dialog.html',
  styleUrl: './category-dialog.scss',
})
export class CategoryDialog {
  private readonly fb = inject(FormBuilder);
  private readonly categoryService = inject(Category);
  private readonly wardrobe = inject(Wardrobe);

  private readonly dialogRef = inject(MatDialogRef<CategoryDialog, CategoryDialogResult>);

  readonly data = inject<CategoryDialogData>(MAT_DIALOG_DATA);

  readonly clothingTypes = CLOTHING_TYPES;
  readonly isEditing = !!this.data.category;

  readonly saving = signal(false);
  readonly saveError = signal('');

  private readonly uniqueNameValidator: ValidatorFn = (
    control: AbstractControl,
  ): ValidationErrors | null => {
    const name = normalizeCategoryName(String(control.value ?? ''));

    if (!name) return null;

    const isDuplicate = this.categoryService
      .categories()
      .some(
        (category) =>
          category.id !== this.data.category?.id && normalizeCategoryName(category.name) === name,
      );

    return isDuplicate ? { duplicateName: true } : null;
  };

  private getCategoryErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'No fue posible conectar con el servidor.';
      }

      if (error.status === 409) {
        return 'Ya existe una categoría con ese nombre.';
      }

      if (error.status === 400) {
        return 'Verifica el nombre y el tipo de categoría.';
      }

      return 'Ocurrió un error al guardar la categoría.';
    }

    if (error instanceof Error) {
      return error.message;
    }

    return 'Ocurrió un error inesperado.';
  }

  readonly form = this.fb.nonNullable.group({
    name: [
      this.data.category?.name ?? '',
      [Validators.required, Validators.maxLength(60), this.uniqueNameValidator],
    ],
    type: this.fb.nonNullable.control<ClothingType>(
      this.data.category?.type ?? 'TOP',
      Validators.required,
    ),
  });

  async save(): Promise<void> {
    if (this.saving()) return;

    this.saveError.set('');
    this.form.controls.name.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const values = this.form.getRawValue();
    const name = values.name.trim().replace(/\s+/g, ' ');

    if (this.data.category) {
      const unchanged = this.data.category.name === name && this.data.category.type === values.type;

      if (unchanged) {
        this.dialogRef.close();
        return;
      }
    }

    this.saving.set(true);

    try {
      if (this.data.category) {
        const previous = this.data.category;

        const nameChanged = previous.name !== name;

        let wardrobeRenamed = false;

        try {
          if (nameChanged) {
            this.wardrobe.renameCategory(previous.name, name);
            wardrobeRenamed = true;
          }

          await this.categoryService.updateCategory(previous.id, name, previous.type);
        } catch (error) {
          if (wardrobeRenamed) {
            try {
              this.wardrobe.renameCategory(name, previous.name);
            } catch (rollbackError) {
              console.error('No fue posible revertir el nombre de las prendas:', rollbackError);

              this.saveError.set(
                'No se pudo completar la edición ni restaurar ' +
                  'automáticamente las prendas. Recarga la página ' +
                  'y revisa sus categorías.',
              );

              return;
            }
          }

          throw error;
        }

        this.dialogRef.close({ action: 'updated' });
        return;
      } else {
        await this.categoryService.addCategory(name, values.type);

        this.dialogRef.close({ action: 'created' });
      }
    } catch (error) {
      this.saveError.set(this.getCategoryErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  cancel(): void {
    if (this.saving()) return;
    this.dialogRef.close();
  }
}
