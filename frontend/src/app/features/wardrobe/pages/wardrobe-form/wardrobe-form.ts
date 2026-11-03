import {
  Component,
  OnInit,
  OnDestroy,
  TemplateRef,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { GarmentAnalysis, GarmentInterpretation } from '../../services/garment-analysis';
import { CLOTHING_TYPES, ClothingType } from '../../models/clothing-category.model';
import { HttpErrorResponse } from '@angular/common/http';
import { normalizeCategoryName } from '../../utils/category.utils';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  ClothingItemInput,
  ClothingSeason,
  ClothingStyle,
  ClothingStatus,
} from '../../models/clothing-item.model';
import { Wardrobe } from '../../services/wardrobe';
import { COLORS, SEASONS, STYLES } from '../../data/clothing-options';
import { MatChipsModule } from '@angular/material/chips';
import { Category } from '../../services/category';
import { Notification } from '../../../../services/notification';

import { SessionContext } from '../../../auth/services/session-context';
import { GarmentDraftStore } from '../../services/garment-draft-store';

export interface PendingGarment {
  id: number;
  filename: string;
  image: string | null;
  thumbnail: string | null;
  file: File | null;
  state: 'queued' | 'processing' | 'analyzing' | 'ready' | 'error' | 'invalid';
  interpretation: GarmentInterpretation | null;
  error: string;
}

@Component({
  selector: 'app-wardrobe-form',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    MatDialogModule,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatChipsModule,
  ],
  templateUrl: './wardrobe-form.html',
  styleUrl: './wardrobe-form.scss',
})
export class WardrobeForm implements OnInit, OnDestroy {
  private readonly dialog = inject(MatDialog);
  private readonly session = inject(SessionContext);
  private readonly draftStore = inject(GarmentDraftStore);
  private draftAccount?: string;
  private draftStorageFailed = false;
  @ViewChild('garmentEditor', { static: true }) private garmentEditor!: TemplateRef<unknown>;
  readonly batchMode = signal(false);
  readonly pendingGarments = signal<PendingGarment[]>([]);
  readonly selectedGarment = signal<number | null>(null);
  private dialogRef?: MatDialogRef<unknown>;
  private nextGarmentId = 0;
  private singleFilename = '';
  private readonly batchControllers = new Map<number, AbortController>();
  private readonly batchQueue: { id: number; file: File; resumed?: boolean }[] = [];
  private activeBatchJobs = 0;

  private resetEditor(): void {
    this.imageVersion++;
    this.useManualEntry();
    this.form.reset({
      name: '',
      categoryId: '',
      color: '',
      seasons: [],
      styles: [],
      status: 'CLEAN',
    });
    this.newCategoryForm.reset({ name: '', type: 'TOP' });
    this.imagePreview.set(null);
    this.imageError.set('');
    this.saveError.set('');
    this.processingImage.set(false);
    this.detailsReady.set(false);
  }

  private applyInterpretation(result: GarmentInterpretation): void {
    this.interpretation.set(result);
    if (!result.recognizable) return;
    this.form.patchValue({
      name: result.name ?? '',
      categoryId: result.categoryId ?? '__new__',
      color: result.color ?? '',
      seasons: [...result.seasons],
      styles: [...result.styles],
    });
    this.newCategoryForm.setValue({ name: result.categoryName ?? '', type: result.type ?? 'TOP' });
  }

  private updateGarment(id: number, changes: Partial<PendingGarment>): void {
    this.pendingGarments.update((items) =>
      items.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
    this.persistDraft();
  }

  private persistDraft(): void {
    if (!this.draftAccount) return;
    const items = this.pendingGarments().map(({ thumbnail, ...item }) => item);
    void this.draftStore.save(this.draftAccount, items).catch(() => this.reportDraftFailure());
  }

  private reportDraftFailure(): void {
    if (this.destroyed || this.draftStorageFailed) return;
    this.draftStorageFailed = true;
    this.notification.error('El navegador no pudo guardar el borrador de prendas.');
  }

  private async restoreDraft(accountId: string): Promise<void> {
    const revision = this.session.revision();
    try {
      const saved = await this.draftStore.load(accountId);
      if (this.destroyed || revision !== this.session.revision()) return;
      this.draftAccount = accountId;
      if (!saved.length) return;

      const items = saved.map((item) => {
        this.nextGarmentId = Math.max(this.nextGarmentId, item.id);
        if (item.file && ['queued', 'processing', 'analyzing'].includes(item.state)) {
          this.batchQueue.push({ id: item.id, file: item.file, resumed: true });
          item = { ...item, state: 'queued' };
        }
        return { ...item, thumbnail: item.file ? URL.createObjectURL(item.file) : null };
      });
      this.batchMode.set(true);
      this.pendingGarments.set(items);
      this.drainBatchQueue();
    } catch {
      this.reportDraftFailure();
    }
  }

  private enqueueGarments(files: File[]): void {
    this.resetEditor();
    this.batchMode.set(true);
    const items = files.map((file) => {
      const id = ++this.nextGarmentId;
      const error = !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
        ? 'Selecciona una imagen JPG, PNG o WebP.'
        : file.size > 5 * 1024 * 1024
          ? 'La imagen no debe superar los 5 MB.'
          : '';
      if (!error) this.batchQueue.push({ id, file });
      return {
        id,
        filename: file.name,
        image: null,
        thumbnail: error ? null : URL.createObjectURL(file),
        file: error ? null : file,
        state: error ? 'invalid' : 'queued',
        interpretation: null,
        error,
      } as PendingGarment;
    });
    this.pendingGarments.update((current) => [...current, ...items]);
    this.persistDraft();
    this.drainBatchQueue();
  }

  private drainBatchQueue(): void {
    // The existing API permits one active analysis per account.
    while (!this.destroyed && this.activeBatchJobs < 1 && this.batchQueue.length) {
      const job = this.batchQueue.shift()!;
      if (!this.pendingGarments().some((item) => item.id === job.id)) continue;
      this.activeBatchJobs++;
      void this.processGarment(job.id, job.file, job.resumed).finally(() => {
        this.activeBatchJobs--;
        this.drainBatchQueue();
      });
    }
  }

  private async processGarment(id: number, file: File, resumed = false): Promise<void> {
    const controller = new AbortController();
    this.batchControllers.set(id, controller);
    const isCurrent = () =>
      !this.destroyed &&
      !controller.signal.aborted &&
      this.pendingGarments().some((item) => item.id === id);
    let image: string | null = null;
    try {
      this.updateGarment(id, { state: 'processing' });
      image = await this.compressImage(file);
      if (!isCurrent()) return;
      this.updateGarment(id, { image, state: 'analyzing' });
      const result = await this.analyzeBatchPhoto(image, controller.signal, resumed, isCurrent);
      if (!isCurrent()) return;
      this.updateGarment(
        id,
        result.recognizable
          ? { state: 'ready', interpretation: result }
          : { state: 'error', error: result.explanation || 'No fue posible reconocer la prenda.' },
      );
    } catch (error) {
      if (!isCurrent()) return;
      this.updateGarment(id, {
        state: image ? 'error' : 'invalid',
        error: image
          ? this.analysisErrorMessage(error)
          : 'No fue posible procesar la imagen. Selecciona otra fotografía.',
      });
    } finally {
      this.batchControllers.delete(id);
    }
  }

  private async analyzeBatchPhoto(
    image: string,
    signal: AbortSignal,
    resumed: boolean,
    isCurrent: () => boolean,
  ): Promise<GarmentInterpretation> {
    try {
      return await this.analyzer.analyze(image, signal);
    } catch (error) {
      if (
        !resumed ||
        !isCurrent() ||
        !(error instanceof HttpErrorResponse) ||
        error.error?.code !== 'ANALYSIS_IN_PROGRESS'
      )
        throw error;

      // The previous page may have disconnected while the provider was still working.
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          signal.removeEventListener('abort', finish);
          resolve();
        };
        const timer = setTimeout(finish, 60_000);
        signal.addEventListener('abort', finish, { once: true });
      });
      if (!isCurrent()) throw error;
      return this.analyzer.analyze(image, signal);
    }
  }

  private analysisErrorMessage(error: unknown): string {
    return error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
      ? error.error.message
      : 'No fue posible analizar la foto. Puedes completar los datos manualmente.';
  }

  removeGarment(id: number): void {
    if (this.selectedGarment() === id) return;
    // A disconnected client does not cancel the provider's work on the server.
    // Keep its queue slot until completion and discard the removed card's result.
    const queuedIndex = this.batchQueue.findIndex((job) => job.id === id);
    if (queuedIndex >= 0) this.batchQueue.splice(queuedIndex, 1);
    this.discardCard(id);
  }

  private discardCard(id: number): void {
    const thumbnail = this.pendingGarments().find((item) => item.id === id)?.thumbnail;
    if (thumbnail) URL.revokeObjectURL(thumbnail);
    this.pendingGarments.update((items) => items.filter((item) => item.id !== id));
    this.persistDraft();
  }

  openGarment(id: number): void {
    if (this.selectedGarment() !== null || this.saving()) return;
    const item = this.pendingGarments().find((item) => item.id === id);
    if (!item?.image || !['ready', 'error'].includes(item.state)) return;
    this.resetEditor();
    this.selectedGarment.set(id);
    this.imagePreview.set(item.image);
    if (item.interpretation) this.applyInterpretation(item.interpretation);
    this.analysisError.set(item.error);
    this.detailsReady.set(true);
    const ref = this.dialog.open(this.garmentEditor, {
      width: '640px',
      maxWidth: '96vw',
      maxHeight: '92dvh',
      ariaLabelledBy: 'garment-editor-title',
      autoFocus: 'first-tabbable',
    });
    this.dialogRef = ref;
    ref.afterClosed().subscribe(() => {
      if (this.destroyed || this.dialogRef !== ref) return;
      this.dialogRef = undefined;
      this.selectedGarment.set(null);
      this.resetEditor();
    });
  }

  closeGarment(): void {
    if (!this.saving()) this.dialogRef?.close();
  }

  private readonly analyzer = inject(GarmentAnalysis);
  readonly types = CLOTHING_TYPES;
  readonly analyzing = signal(false);
  readonly processingImage = signal(false);
  readonly analysisError = signal('');
  readonly interpretation = signal<GarmentInterpretation | null>(null);
  readonly reviewed = signal(false);
  readonly detailsReady = signal(false);
  readonly showDetails = computed(
    () => this.isEditing() || (this.detailsReady() && !this.analyzing() && !this.processingImage()),
  );
  private imageVersion = 0;
  private destroyed = false;
  private analysisController?: AbortController;
  readonly newCategoryForm = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    type: inject(FormBuilder).nonNullable.control<ClothingType>('TOP', Validators.required),
  });

  typeLabel(type: ClothingType | null): string {
    return this.types.find((entry) => entry.value === type)?.label ?? 'Por confirmar';
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.imageVersion++;
    this.analysisController?.abort();
    this.batchQueue.length = 0;
    for (const { thumbnail } of this.pendingGarments()) {
      if (thumbnail) URL.revokeObjectURL(thumbnail);
    }
    this.batchControllers.forEach((controller) => controller.abort());
    this.dialogRef?.close();
  }

  useManualEntry(): void {
    this.analysisController?.abort();
    this.analyzing.set(false);
    this.interpretation.set(null);
    this.analysisError.set('');
    this.reviewed.set(false);
    this.detailsReady.set(true);
  }

  async analyzePhoto(): Promise<void> {
    const image = this.imagePreview();
    if (!image || this.analyzing() || this.saving() || this.processingImage() || this.loading())
      return;
    const version = this.imageVersion;
    this.analysisController?.abort();
    const controller = new AbortController();
    this.analysisController = controller;
    this.analysisError.set('');
    this.interpretation.set(null);
    this.reviewed.set(false);
    this.detailsReady.set(false);
    this.analyzing.set(true);
    try {
      const result = await this.analyzer.analyze(image, controller.signal);
      if (this.destroyed || version !== this.imageVersion || controller.signal.aborted) return;
      this.applyInterpretation(result);
    } catch (error) {
      if (this.destroyed || version !== this.imageVersion || controller.signal.aborted) return;
      this.analysisError.set(
        error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
          ? error.error.message
          : 'No fue posible analizar la foto. Puedes reintentar o completar los datos manualmente.',
      );
    } finally {
      if (
        !this.destroyed &&
        version === this.imageVersion &&
        this.analysisController === controller
      ) {
        this.analyzing.set(false);
        if (!controller.signal.aborted) this.detailsReady.set(true);
      }
    }
  }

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

  async onImageSelected(event: Event, append = false): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    if (this.selectedGarment() !== null) return;
    if (append && !this.isEditing() && !this.batchMode()) {
      const image = this.imagePreview();
      if (
        !files.length ||
        !image ||
        this.loading() ||
        this.saving() ||
        this.analyzing() ||
        this.processingImage()
      )
        return;
      const result = this.interpretation();
      this.pendingGarments.set([
        {
          id: ++this.nextGarmentId,
          filename: this.singleFilename || 'Primera fotografía',
          image,
          thumbnail: null,
          file: null,
          state: result?.recognizable ? 'ready' : 'error',
          interpretation: result?.recognizable ? result : null,
          error: this.analysisError() || (result && !result.recognizable ? result.explanation : ''),
        },
      ]);
      this.enqueueGarments(files);
      input.value = '';
      return;
    }
    if (!this.isEditing() && (files.length > 1 || this.batchMode())) {
      if (!files.length || this.saving() || this.loading() || this.loadError()) return;
      this.enqueueGarments(files);
      input.value = '';
      return;
    }
    const file = input.files?.[0];

    if (!file || this.saving() || this.loading()) return;
    this.imageVersion++;
    const version = this.imageVersion;
    this.useManualEntry();
    this.detailsReady.set(false);
    this.processingImage.set(false);
    if (!this.isEditing())
      this.form.reset({
        name: '',
        categoryId: '',
        color: '',
        seasons: [],
        styles: [],
        status: 'CLEAN',
      });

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

    this.processingImage.set(true);
    try {
      const compressed = await this.compressImage(file);
      if (this.destroyed || version !== this.imageVersion) return;
      this.singleFilename = file.name;
      this.imagePreview.set(compressed);
    } catch {
      if (version === this.imageVersion) this.imageError.set('No fue posible procesar la imagen.');
    } finally {
      if (version === this.imageVersion) this.processingImage.set(false);
    }

    input.value = '';
    if (version === this.imageVersion && this.imagePreview() && !this.isEditing())
      void this.analyzePhoto();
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
    if (!this.showDetails()) return;
    if (
      this.saving() ||
      this.loading() ||
      this.loadError() ||
      this.analyzing() ||
      this.processingImage()
    )
      return;
    if (this.interpretation()?.recognizable && !this.reviewed()) return;
    if (this.form.controls.categoryId.value === '__new__' && this.newCategoryForm.invalid) {
      this.newCategoryForm.markAllAsTouched();
      return;
    }
    this.saveError.set('');

    if (this.form.invalid || !this.imagePreview()) {
      this.form.markAllAsTouched();

      if (!this.imagePreview()) {
        this.imageError.set('Agrega una fotografía de la prenda.');
      }

      return;
    }

    this.saving.set(true);
    if (this.dialogRef) this.dialogRef.disableClose = true;
    const selectedId = this.selectedGarment();

    const values = this.form.getRawValue();

    // Reuse a category added since the analysis rather than duplicating its name.
    if (values.categoryId === '__new__') {
      const proposed = this.newCategoryForm.getRawValue();
      const existing = this.categories().find(
        (category) => normalizeCategoryName(category.name) === normalizeCategoryName(proposed.name),
      );
      if (existing && existing.type === proposed.type) values.categoryId = existing.id;
    }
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
        if (values.categoryId === '__new__') {
          const { categoryId, ...fields } = item;
          await this.wardrobe.addItem({
            ...fields,
            newCategory: this.newCategoryForm.getRawValue(),
          });
        } else {
          await this.wardrobe.addItem(item);
        }

        this.notification.success(
          selectedId !== null ? 'Prenda guardada con éxito.' : 'Prenda agregada a tu guardarropa.',
        );
      }

      if (selectedId !== null) {
        this.discardCard(selectedId);
        this.dialogRef?.close();
      } else {
        void this.router.navigate(['/wardrobe']);
      }
    } catch (error) {
      this.notification.error('No fue posible guardar la prenda.');

      this.saveError.set(error instanceof Error ? error.message : 'Ocurrió un error inesperado.');
    } finally {
      this.saving.set(false);
      if (this.dialogRef) this.dialogRef.disableClose = false;
    }
  }

  onChipSelectionChange(field: 'seasons' | 'styles', value: string, selected: boolean): void {
    if (field === 'seasons') {
      const control = this.form.controls.seasons;
      const season = value as ClothingSeason;
      control.setValue(
        selected
          ? [...new Set([...control.value, season])]
          : control.value.filter((item) => item !== season),
      );
      control.markAsTouched();
    } else {
      const control = this.form.controls.styles;
      const style = value as ClothingStyle;
      control.setValue(
        selected
          ? [...new Set([...control.value, style])]
          : control.value.filter((item) => item !== style),
      );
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
    const accountId = this.session.user()?.id;
    try {
      const [, item] = await Promise.all([
        this.categoryService.loadFromApi(),
        id ? this.wardrobe.loadItemFromApi(id) : Promise.resolve(null),
        !id && accountId ? this.restoreDraft(accountId) : Promise.resolve(),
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
