import { Component, Inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { House } from '../../app-type';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormUtils } from '../../services/formUtils';
import { MatButtonModule } from '@angular/material/button';
import { AnglePicker } from '../angle-picker/angle-picker';

@Component({
  selector: 'app-house-attribute',
  imports: [MatFormFieldModule, MatInputModule, ReactiveFormsModule, MatButtonModule, MatDialogModule],
  templateUrl: './house-attribute.html',
  styleUrl: './house-attribute.scss',
})
export class HouseAttribute {

  form!: FormGroup;

  constructor(@Inject(MAT_DIALOG_DATA) private data: House,
    private dialog: MatDialog,
    private dialogRef: MatDialogRef<HouseAttribute>,
    private fb: FormBuilder,) {
    this.form = this.fb.group({
      name: [this.data?.name || '', Validators.required],
      angle: [this.data?.angle || 0],
      summary:[this.data?.summary || ''],
      community: [this.data?.community || ''],
    });

  }

  onSelectAngle() {
    let angle = 180 - this.form.value.angle
    angle = angle < 0 ? 360 + angle : angle
    const dialogRef = this.dialog.open(AnglePicker, { data: angle })
    dialogRef.afterClosed().subscribe(angle => {
      angle = 180 - angle
      angle = angle < 0 ? 360 + angle : angle
      this.form.get('angle')?.setValue(angle)
    })
  }

  onSubmit() {
    if (this.form.invalid) return;
    let newData: any = { ...this.form.value };
    const change = FormUtils.getChangedFields(newData, this.data)
    console.log(change)
    this.dialogRef.close(change); // 返回结果给调用方
  }
}
