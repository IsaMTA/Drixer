import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-outfit-name-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Guardar outfit</h2>
    <mat-dialog-content>
      <p>Dale un nombre para encontrar esta combinación después.</p>
      <form id="outfit-name-form" (submit)="submit($event)">
        <mat-form-field appearance="outline">
          <mat-label>Nombre del outfit</mat-label>
          <input matInput [formControl]="name" maxlength="80" placeholder="Ej. Viernes casual" />
          @if (name.invalid && name.touched) { <mat-error>Escribe un nombre de hasta 80 caracteres.</mat-error> }
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialog.close()">Cancelar</button>
      <button mat-flat-button type="submit" form="outfit-name-form" [disabled]="name.invalid">Guardar outfit</button>
    </mat-dialog-actions>
  `,
})
export class OutfitNameDialog {
  readonly dialog = inject(MatDialogRef<OutfitNameDialog, string>);
  readonly data = inject<{ name: string }>(MAT_DIALOG_DATA);
  readonly name = new FormControl(this.data.name, { nonNullable: true,
    validators: [Validators.required, Validators.maxLength(80), Validators.pattern(/\S/)] });
  submit(event: Event): void {
    event.preventDefault();
    this.name.markAsTouched();
    if (this.name.valid) this.dialog.close(this.name.value.trim());
  }
}
