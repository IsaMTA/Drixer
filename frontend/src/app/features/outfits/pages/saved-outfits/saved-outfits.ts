import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { Outfits, outfitErrorMessage } from '../../services/outfits';
import { SavedOutfit } from '../../models/outfit.model';
import { SEASONS, STYLES } from '../../../wardrobe/data/clothing-options';
import { ConfirmDialog } from '../../../wardrobe/components/confirm-dialog/confirm-dialog';
import { Notification } from '../../../../services/notification';

@Component({
  imports: [RouterLink, FormsModule, DatePipe, MatButtonModule, MatIconModule],
  selector: 'app-saved-outfits',
  styleUrl: './saved-outfits.scss',
  templateUrl: './saved-outfits.html',
})
export class SavedOutfits implements OnInit {
  private readonly service = inject(Outfits);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(Notification);
  readonly outfits = this.service.items;
  readonly loading = this.service.loading;
  readonly error = this.service.error;
  readonly pending = signal<string | null>(null);
  readonly editingId = signal<string | null>(null);
  readonly editingName = signal('');
  readonly actionError = signal('');

  async ngOnInit(): Promise<void> { await this.reload(); }
  async reload(): Promise<void> {
    if (this.pending()) return;
    this.editingId.set(null);
    this.actionError.set('');
    try { await this.service.load(); } catch { /* Show error and retry in the template. */ }
  }
  available(outfit: SavedOutfit): boolean {
    return outfit.items.every(item => item.clothingItem.status === 'CLEAN');
  }
  seasonLabel(outfit: SavedOutfit): string { return SEASONS.find(item => item.value === outfit.season)?.label ?? 'Todas las temporadas'; }
  styleLabel(outfit: SavedOutfit): string { return STYLES.find(item => item.value === outfit.style)?.label ?? 'Todos los estilos'; }
  startRename(outfit: SavedOutfit): void {
    if (this.pending()) return;
    this.actionError.set('');
    this.editingId.set(outfit.id);
    this.editingName.set(outfit.name);
  }
  async rename(outfit: SavedOutfit): Promise<void> {
    const name = this.editingName().trim();
    if (this.pending() || !name || name.length > 80) return;
    this.pending.set(outfit.id);
    this.actionError.set('');
    try {
      await this.service.rename(outfit.id, name);
      this.editingId.set(null);
      this.notification.success('Nombre actualizado.');
    } catch (error) { this.actionError.set(outfitErrorMessage(error)); }
    finally { this.pending.set(null); }
  }
  async confirmDelete(outfit: SavedOutfit): Promise<void> {
    if (this.pending()) return;
    this.pending.set(outfit.id);
    this.actionError.set('');
    try {
      const confirmed = await firstValueFrom(this.dialog.open(ConfirmDialog, {
        width: '420px', maxWidth: 'calc(100vw - 32px)', data: {
          title: 'Eliminar outfit', message: `¿Deseas eliminar "${outfit.name}"? Tus prendas se conservarán.`, confirmText: 'Eliminar',
        },
      }).afterClosed());
      if (confirmed !== true) return;
      await this.service.delete(outfit.id);
      if (this.editingId() === outfit.id) this.editingId.set(null);
      this.notification.success('Outfit eliminado.');
    } catch (error) { this.actionError.set(outfitErrorMessage(error)); }
    finally { this.pending.set(null); }
  }
}
