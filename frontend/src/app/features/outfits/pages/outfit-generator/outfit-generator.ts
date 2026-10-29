import { OutfitStylist } from '../../components/outfit-stylist/outfit-stylist';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Wardrobe } from '../../../wardrobe/services/wardrobe';
import { SEASONS, STYLES } from '../../../wardrobe/data/clothing-options';
import { ClothingSeason, ClothingStyle } from '../../../wardrobe/models/clothing-item.model';
import { createOutfitPlan, nextOutfitIndex, OutfitPreferences } from '../../utils/outfit-generator.utils';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { Outfits, outfitErrorMessage } from '../../services/outfits';
import { OutfitNameDialog } from '../../components/outfit-name-dialog';
import { Notification } from '../../../../services/notification';

@Component({
  imports: [RouterLink, FormsModule, MatButtonModule, MatIconModule, OutfitStylist],
  selector: 'app-outfit-generator',
  styleUrl: './outfit-generator.scss',
  templateUrl: './outfit-generator.html',
})
export class OutfitGenerator implements OnInit {
  readonly mode = signal<'stylist' | 'quick'>('stylist');
  activateMode(mode: 'stylist' | 'quick', tab?: HTMLButtonElement, event?: Event): void {
    event?.preventDefault();
    this.mode.set(mode);
    tab?.focus();
  }
  private readonly wardrobe = inject(Wardrobe);
  private readonly outfits = inject(Outfits);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(Notification);
  readonly saving = signal(false);
  readonly saved = signal(false);
  readonly saveError = signal('');
  readonly seasons = SEASONS;
  readonly styles = STYLES;
  readonly loading = this.wardrobe.loading;
  readonly error = this.wardrobe.error;
  readonly preferences = signal<OutfitPreferences>({ season: '', style: '', outerwear: false, accessory: false });
  readonly selectedIndex = signal<number | null>(null);
  readonly plan = computed(() => createOutfitPlan(this.wardrobe.items(), this.preferences()));
  readonly outfit = computed(() => {
    const index = this.selectedIndex();
    return index === null ? [] : this.plan().at(index);
  });
  readonly total = this.wardrobe.totalItems;

  async ngOnInit(): Promise<void> { await this.reload(); }

  async reload(): Promise<void> {
    this.saved.set(false);
    this.saveError.set('');
    this.selectedIndex.set(null);
    try { await this.wardrobe.loadFromApi(); } catch { /* The template displays the service error and retry. */ }
  }

  setSeason(season: ClothingSeason | ''): void { this.updatePreferences({ season }); }
  setStyle(style: ClothingStyle | ''): void { this.updatePreferences({ style }); }
  updatePreferences(changes: Partial<OutfitPreferences>): void {
    if (this.saving()) return;
    this.saved.set(false);
    this.saveError.set('');
    this.preferences.update(value => ({ ...value, ...changes }));
    this.selectedIndex.set(null);
  }

  generate(): void {
    if (this.loading() || this.error() || this.saving()) return;
    this.saved.set(false);
    this.saveError.set('');
    this.selectedIndex.set(nextOutfitIndex(this.plan().count, this.selectedIndex()));
  }

  async saveOutfit(): Promise<void> {
    if (this.saving() || this.saved() || !this.outfit().length) return;
    const clothingItemIds = this.outfit().map(item => item.id);
    const { season, style } = this.preferences();
    this.saving.set(true);
    this.saveError.set('');
    try {
      const name = await firstValueFrom(this.dialog.open<OutfitNameDialog, {name: string}, string>(
        OutfitNameDialog, { width: '440px', maxWidth: 'calc(100vw - 32px)', data: {name: ''} },
      ).afterClosed());
      if (!name) return;
      await this.outfits.save({ name, clothingItemIds, season: season || null, style: style || null });
      this.saved.set(true);
      this.notification.success('Outfit guardado correctamente.');
    } catch (error) { this.saveError.set(outfitErrorMessage(error)); }
    finally { this.saving.set(false); }
  }
}
