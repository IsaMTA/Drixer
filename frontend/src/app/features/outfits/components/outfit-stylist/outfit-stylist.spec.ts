import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { vi } from 'vitest';
import { OutfitStylist } from './outfit-stylist';
import { Stylist, StylistResult } from '../../services/stylist';
import { Wardrobe } from '../../../wardrobe/services/wardrobe';
import { Outfits } from '../../services/outfits';
import { SessionContext } from '../../../auth/services/session-context';
import { Notification } from '../../../../services/notification';

describe('OutfitStylist', () => {
  const garment = {id: 'a', name: 'Camisa', color: 'Azul', category: {id: 'cat', name: 'Camisas', type: 'TOP' as const}, status: 'CLEAN' as const, seasons: [], styles: [], imageUrl: null};
  const answer: StylistResult = {message: 'Una opción para tu presentación.', steps: ['Armario consultado'], proposals: [{name: 'Presentación', explanation: 'Colores sobrios.', clothingItemIds: ['a'], items: [garment]}]};
  let component: OutfitStylist;
  let ask: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  beforeEach(async () => {
    ask = vi.fn().mockResolvedValue(answer); save = vi.fn().mockResolvedValue({});
    await TestBed.configureTestingModule({imports: [OutfitStylist], providers: [provideRouter([]),
      {provide: Stylist, useValue: {ask}}, {provide: Wardrobe, useValue: {items: signal([garment])}},
      {provide: Outfits, useValue: {save}}, {provide: Notification, useValue: {success: vi.fn()}},
      {provide: MatDialog, useValue: {open: () => ({afterClosed: () => of('Mi presentación')})}},
    ]}).compileComponents();
    const fixture = TestBed.createComponent(OutfitStylist); component = fixture.componentInstance;
    await fixture.whenStable();
  });
  it('sends occasion, date and mandatory garments and retains context for adjustments', async () => {
    component.message = 'Presentación formal'; component.date = '2026-11-02'; component.requiredId = 'a'; component.addRequired();
    await component.ask();
    expect(ask.mock.calls[0][0]).toMatchObject({message: 'Presentación formal', date: '2026-11-02', requiredIds: ['a'], history: []});
    expect(component.result()).toEqual(answer);
    component.message = 'Algo más casual'; await component.ask();
    expect(ask.mock.calls[1][0].history).toHaveLength(2);
    expect(save).not.toHaveBeenCalled();
  });
  it('excludes a replaced garment and preserves the occasion in request history', async () => {
    component.message = 'Cena'; await component.ask(); await component.ask(garment);
    expect(ask.mock.calls[1][0].excludedIds).toEqual(['a']);
    expect(ask.mock.calls[1][0].history[0].text).toBe('Cena');
    expect(component.available()).toHaveLength(0);
  });
  it('does not replace mandatory garments or submit twice while pending', async () => {
    component.requiredId = 'a'; component.addRequired(); await component.ask(garment);
    expect(ask).not.toHaveBeenCalled();
    ask.mockReturnValue(new Promise(() => {})); component.message = 'Oficina'; void component.ask();
    await component.ask(); expect(ask).toHaveBeenCalledTimes(1); component.cancel();
  });
  it('asks a clarification without creating proposals or saving', async () => {
    ask.mockResolvedValue({message: '¿La cena es formal?', proposals: [], steps: ['Armario consultado']});
    component.message = 'Una cena'; await component.ask();
    expect(component.result()?.message).toContain('formal'); expect(component.result()?.proposals).toEqual([]);
    expect(save).not.toHaveBeenCalled();
  });
  it('clears stale proposals on failure and preserves the prompt for retry', async () => {
    component.message = 'Cena'; await component.ask();
    ask.mockRejectedValue(new HttpErrorResponse({status: 429, error: {message: 'Cuota temporal'}}));
    component.message = 'Con abrigo'; await component.ask();
    expect(component.result()).toBeNull(); expect(component.message).toBe('Con abrigo'); expect(component.error()).toBe('Cuota temporal');
  });
  it('ignores a late response after cancellation or account change', async () => {
    let complete!: (v: StylistResult) => void;
    ask.mockReturnValue(new Promise<StylistResult>(resolve => {complete = resolve;}));
    component.message = 'Cena'; const pending = component.ask(); component.cancel(); complete(answer); await pending;
    expect(component.result()).toBeNull(); expect(component.pending()).toBe(false);
    component.message = 'Oficina'; const switched = component.ask(); TestBed.inject(SessionContext).clear(); complete(answer); await switched;
    expect(component.result()).toBeNull();
  });
  it('saves only the selected proposal and prevents duplicate saves', async () => {
    component.message = 'Presentación'; await component.ask();
    await component.save(answer.proposals[0], 0); await component.save(answer.proposals[0], 0);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toEqual({name: 'Mi presentación', clothingItemIds: ['a'], season: null, style: null});
  });
  it('preserves the original occasion after many adjustments and resets for a new one', async () => {
    component.message = 'Presentación original'; await component.ask();
    for (let i = 0; i < 8; i++) {component.message = `Cambio ${i}`; await component.ask();}
    expect(component.history()).toHaveLength(12); expect(component.history()[0].text).toBe('Presentación original');
    component.reset(); expect(component.history()).toEqual([]); expect(component.result()).toBeNull();
  });
});
