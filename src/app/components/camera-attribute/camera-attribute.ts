import { Component, Inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSliderModule } from '@angular/material/slider';
import { Camera } from '../../app-type';
import { AnglePicker } from '../angle-picker/angle-picker';

@Component({
  selector: 'app-edit-mark',
  imports: [
    MatFormFieldModule,
    MatAutocompleteModule,
    MatInputModule,
    MatButtonModule,
    ReactiveFormsModule,
    MatRadioModule,
    MatSliderModule,
  ],

  templateUrl: './camera-attribute.html',
  styleUrls: ['./camera-attribute.css']
})
export class CameraAttribute {

  form: FormGroup;
  title = '';

  isShowZnzUI = false;
  isClickZnz = false;

  camera_types = [
    { name: "枪机", src: "qiangji" },
    { name: "球机", src: "qiuji" },
    { name: "电警", src: "dianjing" },
    { name: "卡口", src: "kakou" },
    { name: "社会监控", src: "shehui" },
    { name: "高空瞭望", src: "gaokong" },
    { name: "全景", src: "quanjing" }
  ]

  scales = [512000, 256000, 128000, 64000, 32000, 16000, 8000, 4000, 2000, 1000, 500, 250];

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<CameraAttribute>,
    private dialog:MatDialog,
    @Inject(MAT_DIALOG_DATA) public data: Camera,
  ) {
    this.title = this.data.id ? '编辑监控信息' : '添加监控点';

    const c = this.data || {};

    this.form = this.fb.group({
      camera_type: [c.camera_type || ''],
      name: [c.name || '', Validators.required],
      owner: [c.owner || ''],
      angle: [c.angle ?? 0],
      display_scale: [c.display_scale ?? 8000],
    });
  }

  // -----------------------------------------------------
  // 监控类型选择
  // -----------------------------------------------------
  onCameraTypeChange(e: any) {
    this.form.get('type')?.setValue(e.value);
  }

  // -----------------------------------------------------
  // 指南针
  // -----------------------------------------------------
  onAngleInput() {
    // this.isShowZnzUI = true;
    const dialogRef = this.dialog.open(AnglePicker,{data:this.form.get('angle')?.value})
    dialogRef.afterClosed().subscribe(angle=>{
      this.form.get('angle')?.setValue(angle)
    })
  }

  // -----------------------------------------------------
  // 提交
  // -----------------------------------------------------
  onSubmit() {
    const v = this.form.value;
    this.dialogRef.close(v);
  }

  onCancel() {
    this.dialogRef.close();
  }

}
