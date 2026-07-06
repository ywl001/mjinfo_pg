import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { Component, computed, inject, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { LayerConfig, LocalStorageKey } from '../app-type';
import { AppStore } from '../services/app.store';
import { AppEventType, EventBus } from '../services/event.bus';
import { FormUtils } from '../services/formUtils';
import { LocalStorgeService } from '../services/local-storge.service';
import { SymbolService } from '../services/symbol.service';

@Component({
  selector: 'app-layer-config-dialog',
  standalone: true,
  imports: [FormsModule,
    MatCheckboxModule, MatDialogModule,
    MatButtonModule,
    MatFormFieldModule, MatChipsModule, MatAutocompleteModule, MatInputModule],
  template: `
    <div class="root">
      <h2 mat-dialog-title>图层显示设置</h2>
  
      <div class="dialog-body" mat-dialog-content>
        @for(item of config;track $index){
          <mat-checkbox [(ngModel)]="item.isShow">{{item.label}}</mat-checkbox>
        }

        <mat-form-field appearance="outline">
          <mat-label>标注层图标过滤:</mat-label>

          <!-- chips 列表 -->
          <mat-chip-grid #symbolChipsGrid aria-label="Symbol chips">
            @for (keyword of selectedSymbols(); track keyword) {
              <mat-chip-row (removed)="removeSymbol(keyword)">
                {{ keyword }}
                <button matChipRemove>X</button>
              </mat-chip-row>
            }
          </mat-chip-grid>

          <!-- 输入框 signal 的 value/set -->
          <input matInput
                [value]="symbolValue()"
                (input)="symbolValue.set($event.target.value)"
                [matAutocomplete]="auto"
                [matChipInputFor]="symbolChipsGrid"
                [matChipInputSeparatorKeyCodes]="separatorKeysCodes" />

          <mat-autocomplete #auto="matAutocomplete"
                            (optionSelected)="onSymbolSelected($event)">
            @for (icon of filteredIcons(); track icon.name) {
              <mat-option [value]="icon.name">
                <img class="option-img" [src]="icon.icon" height="25" />
                <span>{{ icon.name }}</span>
              </mat-option>
            }
          </mat-autocomplete>

        </mat-form-field>

      </div>
  
      <div mat-dialog-actions align="end">
        <button mat-raised-button color="primary" (click)="confirm()">确定</button>
      </div>
    </div>
  `,
  styles: [`
    .root{
      height:100%;
      margin: 16px;
    }
    .dialog-body {
      display: flex;
      flex-direction: column;
      gap: 8px;
     

      height:100%
    }
    h2 {
      margin-bottom: 8px;
      margin-left:10px;
    }
  `]
})
export class LayerConfigDialog {

  readonly separatorKeysCodes: number[] = [ENTER, COMMA];
  private dialogRef = inject(MatDialogRef<LayerConfigDialog>);
  config: LayerConfig[]

  filteredIcons
  icons: any[];
  symbolValue = model('')

  selectedSymbols = signal<string[]>([]);

  constructor(private appStore: AppStore,
    private symbolService: SymbolService,
    private eventBus: EventBus,
    private local: LocalStorgeService) {
    this.config = this.appStore.layerConfig()
    this.selectedSymbols = this.appStore.markSymbolFilter
    
    this.icons = Array.from(this.symbolService.picSymbols.entries()).map(([name, icon]) => ({
      name,icon
    }));
    console.log(this.icons)
    // 初始化拼音
    this.icons.forEach(icon => {
      icon.fullPinyin = FormUtils.getPinyin(icon.name)
      icon.firstSpell = FormUtils.getPinyinFirst(icon.name)
    });

    this.filteredIcons = computed(() => {
      const value = this.symbolValue();
      return this.filterIcons(value || '')
    })
  }

  /** 中文 + 拼音全拼 + 首拼 模糊匹配 */
  private filterIcons(value: string): any[] {
    console.log(value)
    const filterValue = value.trim().toLowerCase();
    if (!filterValue) return this.icons;

    return this.icons.filter(icon =>
      icon.name.includes(filterValue) ||
      icon.fullPinyin?.includes(filterValue) ||
      icon.firstSpell?.includes(filterValue)
    );
  }

  removeSymbol(keyword: string) {
    console.log(keyword)
    this.selectedSymbols.update(symbols => {
      const index = symbols.indexOf(keyword)
      if (index < 0) {
        return symbols
      }
      symbols.splice(index, 1)
      return [...symbols]
    })
  }

  onSymbolSelected(e: MatAutocompleteSelectedEvent) {
    const value = e.option.viewValue;
  
    this.selectedSymbols.update(list =>
      list.includes(value) ? list : [...list, value]
    );
  
    // 清空输入框
    this.symbolValue.set('');
  
    // 为避免自动选中状态保持
    e.option.deselect();
  }

  confirm() {
    // const changes = FormUtils.getChangedFields(this.config, this.appStore.layerConfig())
    // console.log(changes)
    console.log(this.selectedSymbols())
    this.appStore.markSymbolFilter.set(this.selectedSymbols())
    this.appStore.layerConfig.set(this.config); // 更新全局状态
    this.local.setObject(LocalStorageKey.LAYER_CONFIG, this.config)

    this.config.forEach(item => {
      this.eventBus.emit(AppEventType.REFRESH_LAYER, item.layerName)
    })

    this.dialogRef.close();
  }
}
