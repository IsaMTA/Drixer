
import { Component, inject } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-delete-clothing-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  templateUrl: './delete-clothing-dialog.html'
})
export class DeleteClothingDialog {
  readonly data = inject<{ name: string }>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject(MatDialogRef<DeleteClothingDialog>);

  cancel(): void {
    this.dialogRef.close(false);
  }

  confirm(): void {
    this.dialogRef.close(true);
  }
}
