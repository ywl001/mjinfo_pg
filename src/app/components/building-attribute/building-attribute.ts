import { MatFormFieldModule } from '@angular/material/form-field';
import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import Graphic from '@arcgis/core/Graphic';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatRadioModule } from '@angular/material/radio';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { Building } from '../../app-type';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {MatSlideToggleModule} from '@angular/material/slide-toggle';

@Component({
  selector: 'app-building',
  templateUrl: './building-attribute.html',
  styleUrls: ['./building-attribute.scss'],
  imports: [MatFormFieldModule, MatCheckboxModule,MatSlideToggleModule, MatAutocompleteModule, MatButtonModule, MatRadioModule, ReactiveFormsModule, MatInputModule, MatDialogModule]
})
export class BuildingAttribute {
  form!: FormGroup;
  towns = ['白鹤镇', '小浪底镇', '朝阳镇', '送庄镇', '会盟镇', '平乐镇', '城关镇', '麻屯镇', '常袋镇', '横水镇', '河阳街道', '吉利街道', '康乐街道', '西霞街道'];

  constructor(
    private fb: FormBuilder,
    @Inject(MAT_DIALOG_DATA) public data: Building,
    private dialogRef: MatDialogRef<BuildingAttribute>
  ) { }

  ngOnInit() {
    const units: number[] = this.data?.units || [];

    // 判断是否所有单元户数相同
    let differentHomeCount = false; // 默认相同
    let count_unit = 0;
    let count_home = 0;
    let unitsInput = '';

    if (units.length > 0) {
      count_unit = units.length;
      count_home = units[0];

      for (const u of units) {
        if (u !== count_home) {
          differentHomeCount = true;
          break;
        }
      }

      if (differentHomeCount) {
        unitsInput = units.join(',');
      }
    }

    this.form = this.fb.group({
      name: [this.data?.name || '', Validators.required],
      display_name: [this.data?.display_name || '', Validators.required],
      count_floor: [this.data?.count_floor || null],
      count_unit: [!differentHomeCount ? count_unit : null],
      count_home: [!differentHomeCount ? count_home : null],
      town: [this.data?.town || ''],
      community: [this.data?.community || ''],
      xiaoqu: [this.data?.xiaoqu || ''],
      sort_type: [this.data?.sort_type || '1'],
      differentHomeCount: [differentHomeCount],
      unitsInput: [differentHomeCount ? unitsInput : '']
    });
  }

  get customUnitsErrorMessage(): string {
    const ctrl = this.form.get('custom_units');
    if (ctrl?.hasError('required')) return '请输入每单元户数';
    if (ctrl?.hasError('invalidNumber')) return '输入格式错误，只能包含正整数，用逗号或空格分隔';
    return '';
  }

  onSubmit() {
    if (this.form.invalid) return;
  
    const value = this.form.value;
  
    // 生成 units 数组
    let units: number[] = [];
  
    if (!value.differentHomeCount) {
      // 所有单元户数相同
      const count_unit = Number(value.count_unit);
      const count_home = Number(value.count_home);
      if (!count_unit || !count_home) {
        alert('请填写单元数和每单元户数');
        return;
      }
      units = Array(count_unit).fill(count_home);
    } else {
      // 用户自定义输入
      const text = (value.unitsInput || '').trim();
      if (!text) {
        alert('请填写每单元户数');
        return;
      }
      // 允许以逗号、空格分隔
      const arr = text.split(/[\s,，]+/).map(Number);
      if (arr.some(isNaN)) {
        alert('每单元户数格式错误（只能是数字，用逗号或空格分隔）');
        return;
      }
      units = arr;
    }
  
    // 构建最终提交对象，去掉中间控制字段
    const { differentHomeCount, unitsInput, count_unit, count_home, ...rest } = value;
    const result = {
      ...rest,
      units
    };
  
    console.log('✅ 最终提交数据:', result);
    this.dialogRef.close(result);
  }
  
}
