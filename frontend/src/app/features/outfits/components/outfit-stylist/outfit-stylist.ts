import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { Wardrobe } from '../../../wardrobe/services/wardrobe';
import { SessionContext } from '../../../auth/services/session-context';
import { Stylist, StylistMessage, StylistProposal, StylistResult } from '../../services/stylist';
import { Outfits, outfitErrorMessage } from '../../services/outfits';
import { OutfitNameDialog } from '../outfit-name-dialog';
import { Notification } from '../../../../services/notification';

@Component({
  selector: 'app-outfit-stylist',
  imports: [FormsModule, RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './outfit-stylist.html', styleUrl: './outfit-stylist.scss',
})
export class OutfitStylist implements OnDestroy {
  private readonly stylist = inject(Stylist);
  private readonly wardrobe = inject(Wardrobe);
  private readonly outfits = inject(Outfits);
  private readonly dialog = inject(MatDialog);
  private readonly notification = inject(Notification);
  private readonly session = inject(SessionContext);
  private controller?: AbortController;
  private destroyed = false;
  message = '';
  date = '';
  requiredId = '';
  readonly requiredIds = signal<string[]>([]);
  readonly excludedIds = signal<string[]>([]);
  readonly history = signal<StylistMessage[]>([]);
  readonly result = signal<StylistResult | null>(null);
  readonly pending = signal(false);
  readonly saving = signal<number | null>(null);
  readonly saved = signal<number[]>([]);
  readonly error = signal('');
  readonly saveError = signal('');
  readonly available = computed(() => this.wardrobe.items().filter(i => i.status === 'CLEAN' && !this.excludedIds().includes(i.id)));
  readonly requiredItems = computed(() => this.wardrobe.items().filter(i => this.requiredIds().includes(i.id)));
  readonly excludedItems = computed(() => this.wardrobe.items().filter(i => this.excludedIds().includes(i.id)));
  constructor() {
    effect(() => {this.session.revision(); this.reset();});
  }
  ngOnDestroy(): void {this.destroyed = true; this.controller?.abort();}
  reset(): void {
    this.controller?.abort(); this.controller = undefined;
    this.pending.set(false); this.result.set(null); this.history.set([]);
    this.requiredIds.set([]); this.excludedIds.set([]); this.saved.set([]);
    this.error.set(''); this.saveError.set(''); this.message = ''; this.date = ''; this.requiredId = '';
  }
  addRequired(): void {
    if (this.pending() || this.saving() !== null || !this.requiredId || this.requiredIds().length >= 5) return;
    if (!this.requiredIds().includes(this.requiredId)) this.requiredIds.update(ids => [...ids, this.requiredId]);
    this.requiredId = ''; this.invalidate();
  }
  removeRequired(id: string): void {this.requiredIds.update(ids => ids.filter(i => i !== id)); this.invalidate();}
  restore(id: string): void {this.excludedIds.update(ids => ids.filter(i => i !== id)); this.invalidate();}
  invalidate(): void {this.result.set(null); this.saved.set([]); this.saveError.set('');}

  async ask(replacement?: {id: string; name: string}): Promise<void> {
    if (this.pending() || this.saving() !== null) return;
    const text = replacement ? `Reemplaza la prenda «${replacement.name}» en las propuestas y conserva la ocasión y las demás preferencias.` : this.message.trim();
    if (!text || text.length > 1200) return;
    if (replacement) {
      if (this.requiredIds().includes(replacement.id)) {this.error.set('Quita primero esta prenda de las obligatorias.'); return;}
      if (this.excludedIds().length >= 30) {this.error.set('Restaura alguna prenda o comienza una nueva consulta.'); return;}
      this.excludedIds.update(ids => [...new Set([...ids, replacement.id])]);
      this.message = text;
    }
    const history = this.history().slice(-12);
    const revision = this.session.revision();
    const controller = new AbortController(); this.controller = controller;
    this.pending.set(true); this.error.set(''); this.saveError.set('');
    // Older proposals cannot be saved while a new request is pending or fails.
    this.invalidate();
    try {
      const result = await this.stylist.ask({message: text, ...(this.date ? {date: this.date} : {}), requiredIds: this.requiredIds(), excludedIds: this.excludedIds(), history}, controller.signal);
      if (this.destroyed || controller.signal.aborted || revision !== this.session.revision()) return;
      this.result.set(result);
      const summary = [result.message, ...result.proposals.map(p => `${p.name}: ${p.items.map(i => `${i.name} (${i.id})`).join(', ')}. ${p.explanation}`)].join('\n').slice(0, 2500);
      const updated: StylistMessage[] = [...history, {role: 'user', text}, {role: 'assistant', text: summary}];
      // Keep the original occasion even in long refinement conversations.
      this.history.set(updated.length > 12 ? [updated[0], ...updated.slice(-11)] : updated);
      this.message = '';
    } catch (error) {
      if (controller.signal.aborted || this.destroyed || revision !== this.session.revision()) return;
      this.message = text;
      this.error.set(error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
        ? error.error.message : 'No fue posible consultar al estilista. Puedes reintentar o usar la combinación rápida.');
    } finally {if (this.controller === controller) {this.pending.set(false); this.controller = undefined;}}
  }
  cancel(): void {this.controller?.abort(); this.controller = undefined; this.pending.set(false);}

  async save(proposal: StylistProposal, index: number): Promise<void> {
    if (this.pending() || this.saving() !== null || this.saved().includes(index) || this.result()?.proposals[index] !== proposal) return;
    const revision = this.session.revision();
    this.saving.set(index); this.saveError.set('');
    try {
      const suggested = `${proposal.name}${this.date ? ` · ${this.date}` : ''}`.slice(0, 80);
      const name = await firstValueFrom(this.dialog.open<OutfitNameDialog, {name: string}, string>(OutfitNameDialog,
        {width: '440px', maxWidth: 'calc(100vw - 32px)', data: {name: suggested}}).afterClosed());
      if (!name || this.destroyed || revision !== this.session.revision()) return;
      await this.outfits.save({name, clothingItemIds: proposal.clothingItemIds, season: null, style: null});
      if (this.destroyed || revision !== this.session.revision()) return;
      this.saved.update(ids => [...ids, index]); this.notification.success('Outfit guardado correctamente.');
    } catch (error) {if (!this.destroyed && revision === this.session.revision()) this.saveError.set(outfitErrorMessage(error));}
    finally {this.saving.set(null);}
  }
}
