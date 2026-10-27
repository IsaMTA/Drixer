import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

export interface UserProfile {
  id: string; email: string; username: string; firstName: string; lastName: string | null;
  birthday: string; phone: string; avatarUrl: string | null; createdAt: string;
}
@Injectable({providedIn: 'root'})
export class SessionContext {
  readonly user = signal<UserProfile | null>(null);
  readonly revision = signal(0);
  setUser(user: UserProfile): void {
    if (this.user()?.id !== user.id) this.revision.update(value => value + 1);
    this.user.set(user);
  }
  clear(): void { this.revision.update(value => value + 1); this.user.set(null); }
}

// Collections are immediately hidden on logout/account switches, including before view teardown.
export function accountCollection<T>() {
  const session = inject(SessionContext);
  const state = signal<{revision: number; items: T[]}>({revision: -1, items: []});
  const items = computed(() => state().revision === session.revision() ? state().items : []);
  effect(() => {
    const revision = session.revision();
    untracked(() => {
      if (state().revision !== revision) state.set({revision, items: []});
    });
  });
  const set = (value: T[]) => state.set({revision: session.revision(), items: value});
  return {asReadonly: () => items, set, update: (transform: (value: T[]) => T[]) => set(transform(items()))};
}
