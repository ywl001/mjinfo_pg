import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCheckbox } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatRadioModule } from '@angular/material/radio';
import { TableName } from '../../app-type';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';


@Component({
  selector: 'app-select-focus-type',
  templateUrl: './select-focus-type.component.html',
  styleUrls: ['./select-focus-type.component.scss'],
  imports: [MatFormFieldModule, MatRadioModule, MatDialogModule, FormsModule,MatButtonModule,MatInputModule]
})
export class SelectFocusTypeComponent {

  focusTypes = [
    { label: '前科人员', code: 1 },
    { label: '上访人员', code: 2 },
    { label: '精神病人', code: 3 },
    { label: '不良少年', code: 4 },
    { label: '吸毒人员', code: 5 },
    { label: '六失一偏', code: 6 },
    { label: '租住人员', code: 6 },
    { label: '其他情况', code: 6 }
  ];

  selectedCode: any = this.focusTypes[0]
  remark: string = '';


  constructor(
    public dialogRef: MatDialogRef<SelectFocusTypeComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) { }

  ngOnInit(): void {
    // 默认选中 Option 2
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }

  onConfirm(): void {
    const data = {
      tableName: TableName.people_focus,
      tableData: {
        people_id: this.data.id,
        type_code: this.selectedCode.code,
        type: this.selectedCode.label,
        remark: this.remark
      }
    }

    this.dialogRef.close(data);
  }
}
