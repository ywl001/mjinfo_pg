import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { map, Observable, startWith } from 'rxjs';
import { Mark } from '../../app-type';
import { FormUtils } from '../../services/formUtils';
import { SymbolService } from '../../services/symbol.service';

interface IconItem {
  name: string; // 中文名
  icon: string;
  fullPinyin?: string; // 全拼
  firstSpell?: string; // 首拼
}

@Component({
  selector: 'app-mark',
  imports: [MatFormFieldModule,
     MatAutocompleteModule, 
     ReactiveFormsModule, 
     MatInputModule, 
     MatButtonModule,MatDialogModule,AsyncPipe],
  templateUrl: './mark.attribute.html',
  styleUrls: ['./mark.attribute.scss']
})
export class MarkAttribute {

  form!: FormGroup;
  scales = [512000, 256000, 128000, 64000, 32000, 16000, 8000, 4000, 2000, 1000, 500, 250];

  filteredIcons$!: Observable<IconItem[]>;

  icons:IconItem[];

  constructor(@Inject(MAT_DIALOG_DATA) private data: Mark,
    private dialogRef: MatDialogRef<MarkAttribute>,
    private symbolService:SymbolService,
    private fb: FormBuilder,) {
    this.form = this.fb.group({
      name: [this.data?.name || '', Validators.required],
      tel: [this.data?.tel || '' ],
      symbol: [this.data?.symbol || ''],
      display_scale: [this.data?.display_scale || '',Validators.required],
      summary: [this.data?.summary || '']
    });


    this.icons = Array.from(this.symbolService.picSymbols.entries()).map(([name, url]) => ({
      name,
      icon: url,
    }));
  
  }

  ngOnInit(): void {
    // 初始化拼音
    this.icons.forEach(icon => {
      icon.fullPinyin = FormUtils.getPinyin(icon.name)
      icon.firstSpell = FormUtils.getPinyinFirst(icon.name)
    });

    this.filteredIcons$ = this.form.get('symbol')!.valueChanges.pipe(
      startWith(''),
      map(value => this.filterIcons(value || ''))
    );
  }

  /** 中文 + 拼音全拼 + 首拼 模糊匹配 */
  private filterIcons(value: string): IconItem[] {
    const filterValue = value.trim().toLowerCase();
    if (!filterValue) return this.icons;

    return this.icons.filter(icon =>
      icon.name.includes(filterValue) ||
      icon.fullPinyin?.includes(filterValue) ||
      icon.firstSpell?.includes(filterValue)
    );
  }

  onSubmit() {
    if (this.form.invalid) return;

    let newData: any = { ...this.form.value };
    const change = FormUtils.getChangedFields(newData, this.data)
    this.dialogRef.close(change); // 返回结果给调用方
  }
}
