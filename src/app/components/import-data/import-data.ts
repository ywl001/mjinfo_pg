import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTableModule } from '@angular/material/table';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import * as XLSX from 'xlsx';
import { PreviewTable } from './preview-table';
import { importPeopleData, TableName } from '../../app-type';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ApiService } from '../../services/api.service';
import * as toastr from 'toastr';
import { DialogRef } from '@angular/cdk/dialog';
import Swal from 'sweetalert2';
import { map } from 'rxjs';
import { AppStore } from '../../services/app.store';

type FieldMap = Record<string, string>;

@Component({
  selector: 'app-import-data',
  standalone: true,
  templateUrl: './import-data.html',
  styleUrls: ['./import-data.scss'],
  imports: [
    CommonModule,
    FormsModule,
    MatTableModule,
    MatButtonModule,
    MatCheckboxModule,
    MatButtonToggleModule,
    PreviewTable,
  ],
})
export class ImportDataComponent {
  // === 基础状态 ===
  mode: 'paste' | 'file' = 'paste';
  includeSameHousehold = false;
  isImport = false;
  displayedColumns: string[] = [];

  // === 数据区 ===
  submitData: any[] = [];
  private _peopleData: any[] = [];

  isShowSameHousehold = false

  title:string = ''

  importedTable: TableName = TableName.people_building;

  // === 字段映射 ===
  private readonly fieldMap: FieldMap = {
    "房间号": "room_number",
    "房间号码": "room_number",
    "住户号码": "room_number",
    "姓名": "name",
    "房主姓名": "name",
    "业主名称": "name",
    "业主姓名": "name",
    "电话": "tel",
    "联系电话": "tel",
    "移动电话": "tel",
    "联系方式": "tel",
    "手机号": "tel",
    "楼号": 'building_name',
    "楼栋号": 'building_name',
    "楼栋名称": 'building_name',
    "楼栋编号": 'building_name',
    "身份证号码": 'pid',
    "身份证号": 'pid',
    "身份证": 'pid',
    "部门": 'department',
    "职务": 'title'
  };

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: importPeopleData,
    private dialogRef: DialogRef<ImportDataComponent>,
    private api: ApiService,
    private store: AppStore,
    private cdr: ChangeDetectorRef
  ) {
    this.isShowSameHousehold = data.target_table === TableName.building
    this.title = `导入${data.name}人员`
  }

  // === Getter / Setter ===
  get peopleData(): any[] {
    return this._peopleData;
  }
  set peopleData(value: any[]) {
    if (!value.length) return;
    this._peopleData = value;
    this.processPeopleData(value);
  }

  // === 模式切换 ===
  onModeChange(e: any) {
    this.peopleData = [];
  }

  // === 粘贴导入 ===
  onPaste(event: ClipboardEvent) {
    event.preventDefault();
    const text = event.clipboardData?.getData('text/plain');
    if (!text) return;
    this.handlePasteData(text);
  }

  // === 文件导入 ===
  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.handleFileData(file);
  }

  // === 核心处理 ===
  private async processPeopleData(value: any[]) {
    this.submitData = this.mapFieldsArray(value, this.fieldMap);
    console.log(this.submitData);
    console.log(this.data)
    // 若导入表是 people_building 且未指定单楼栋，则需匹配楼栋 ID
    if (this.data.target_table === TableName.building) {
      console.log('导入小区')
      this.importedTable = TableName.people_building
      if (this.data.target_id) {
        this.submitData = this.submitData.map(v => ({
          ...v,
          building_id: this.data.target_id,
        }));
        this.isImport = true;
        this.cdr.detectChanges();
      } else {
        console.log('导入小区')
        const buildingNames = [...new Set(
          this.submitData.map(v => v['building_name']?.trim()).filter(Boolean)
        )];

        if (buildingNames.length === 0) {
          Swal.fire('错误', '请确保导入数据包含“楼号”字段', 'error');
          return
        }
        this.matchBuildingIds(buildingNames);
      }
    } else if (this.data.target_table === TableName.mark) {
      this.importedTable = TableName.people_mark
      this.submitData = this.submitData.map(v => ({
        ...v,
        mark_id: this.data.target_id,
      }));
      this.isImport = true;
      this.cdr.detectChanges();
    }
  }

  // === 楼栋匹配 ===
  private matchBuildingIds(buildingNames: string[]) {
    this.api.matchBuilding(buildingNames).pipe(
      map((data: any[]) => {
        const buildingMap: Record<string, any> = {};
        const failed: any[] = [];
        for (const r of data) (r.id ? buildingMap[r.name] = r : failed.push(r));
        return { buildingMap, failed };
      })
    ).subscribe(res => {
      if (res.failed.length) {
        const html = res.failed.map(f => `<div>${f.name} → ${f.reason}</div>`).join('');
        Swal.fire({
          title: '楼栋匹配失败',
          html,
          icon: 'warning',
          width: '600px',
        });
      } else {
        this.submitData = this.submitData.map(v => ({
          ...v,
          building_id: res.buildingMap[v['building_name']?.trim()]?.id,
          table_name: TableName.people_building
        }));
        toastr.info('所有楼栋已匹配，可以导入数据');
        this.isImport = true;
        this.cdr.detectChanges();
      }
    });
  }

  // === 导入前验证 ===
  private validateData(): string[] {
    if (!this.submitData.length) return ['无可导入数据'];

    const firstRow = this.submitData[0];
    const missing: string[] = [];

    // 核心字段验证逻辑
    const hasTel = 'tel' in firstRow;
    const hasPid = 'pid' in firstRow;
    const hasRoom = 'room_number' in firstRow;
    const hasBuilding = 'building_id' in firstRow;
    const hasMark = 'mark_id' in firstRow;

    // 检查 tel / pid 至少一列存在
    if (!hasTel && !hasPid) {
      missing.push('必须包含 "手机号" 或 "身份证号" 列中的至少一个');
    }

    // 其他必要列
    if (this.importedTable === TableName.people_building) {
      if (!hasRoom) missing.push('缺少列 "room_number"');
      if (!hasBuilding) missing.push('缺少列 "building_id"');
    } else if (this.importedTable === TableName.people_mark) {
      if (!hasMark) missing.push('缺少列 "mark_id"');
    }

    return missing;
  }

  // === 执行导入 ===
  onImport() {
    if (!this.submitData.length) {
      Swal.fire('错误', '没有可导入的数据', 'error');
      return
    }

    const missing = this.validateData();
    if (missing.length) {
      Swal.fire({
        title: '数据验证失败',
        html: missing.map(m => `<div>${m}</div>`).join(''),
        icon: 'error',
        width: '600px',
      });
      return
    }

    console.log(this.submitData)
    console.log(this.store.user());
    

    this.dialogRef.close();
    if (this.store.user()) {
      this.startImportSse({
        with_same_home: this.includeSameHousehold,
        table_name: this.importedTable,
        create_user: this.store.user()?.id,
        data: this.submitData,
      });
    }
  }

  // === 工具方法 ===
  private handlePasteData(text: string) {
    const rows = text.trim().split(/\r?\n/).map(r => r.split('\t'));
    if (!rows.length) return;
    const header = rows[0];
    this.displayedColumns = header;
    this.peopleData = rows.slice(1).map(r =>
      Object.fromEntries(r.map((v, i) => [header[i], v]))
    );
  }

  private isValidRoomNumber(room: string): boolean {
    return /^\d{1,2}-\d{3,4}$/.test(room);
  }

  private handleFileData(file: File) {
    const reader = new FileReader();
    reader.onload = e => {
      const workbook = XLSX.read(new Uint8Array(e.target?.result as ArrayBuffer), { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(sheet);
      this.displayedColumns = Object.keys(json[0] || {});
      this.peopleData = json;
      this.cdr.detectChanges();
    };
    reader.readAsArrayBuffer(file);
  }

  private mapFieldsArray<T extends object>(arr: T[], map: FieldMap): Record<string, any>[] {
    return arr.map(item => {
      const result: Record<string, any> = {};
      for (const [srcKey, targetKey] of Object.entries(map)) {
        if (srcKey in item) {
          result[targetKey] = (item as any)[srcKey];
        }
      }
      return result;
    });
  }

  // === SSE 导入 ===
  async startImportSse(payload: any) {
    const response = await fetch('/pg_api/api/people/building/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '', results: any[] = [];

    while (true) {
      console.log('while loop')
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop()!;

      for (const chunk of parts) {
        const eventLine = chunk.split('\n').find(l => l.startsWith('event:'));
        const dataLine = chunk.split('\n').find(l => l.startsWith('data:'));
        if (!eventLine || !dataLine) continue;

        const event = eventLine.replace('event:', '').trim();
        const parsed = JSON.parse(dataLine.replace('data:', '').trim());

        if (event === 'success')
          toastr.info(`导入成功：${parsed.name} (${parsed.room_number})`);
        else if (event === 'fail') {
          toastr.error(`导入失败：${parsed.name} → ${parsed.reason}`);
          results.push(parsed);
        } else if (event === 'done') {
          toastr.success('导入完成');
          if (results.length) {
            const html = results.map(r => `<div>${r.name} (${r.room_number}) → ${r.reason}</div>`).join('');
            Swal.fire({ title: '导入失败记录', html, icon: 'warning', width: '600px' });
          }
          return;
        }
      }
    }
  }
}
