import { ChangeDetectorRef, Component, effect, inject, Input, ViewChild } from '@angular/core';
import Swal from 'sweetalert2';
import * as toastr from 'toastr';
import { People, RelativeFlag, TipsContent, TableName, UpdateData } from '../../../app-type';
import { FormUtils } from '../../../services/formUtils';
import { AppEventType, EventBus } from '../../../services/event.bus';
import { AppStore } from '../../../services/app.store';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-relative-info',
  templateUrl: './relative-info.component.html',
  styleUrls: ['./relative-info.component.scss'],
})
export class RelativeInfoComponent {

  private store = inject(AppStore)
  private eventBus = inject(EventBus)

  private _data!: People;

  relatives = this.store.directRelatives();

  relativeInfo = new Map()

  @Input()
  set data(value: People) {
    if (value) {
      this._data = value;
      this.store.relativeBasePeople.set(this.data)
    }
  }

  get data() {
    return this._data;
  }

  getRelation(p: People) {
    return FormUtils.getRelation(this.data, p)
  }

  constructor(private cdr: ChangeDetectorRef) {
    effect(() => {
      this.relatives = this.store.directRelatives()
      if (!this.relatives?.length) return;

      for (const p of this.relatives) {
        this.relativeInfo.set(p.id, this.getRelation(p));
      }
      this.cdr.detectChanges()
    })
  }

  ngOnInit() {
  }

  onChageBasePeople(p: People) {
    console.log(p)
    Swal.fire({
      title: `确定要改变基准人员为${p.name}吗？`,
      showCancelButton: true,
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    }).then(result => { 
      if (result.isConfirmed) {
        this.data = p
      } else if (result.isDismissed) {
        console.log('cancel')
      }
    })
  }

  onBreakRelative(p: People) {
    Swal.fire({
      title: TipsContent.delRelation,
      showCancelButton: true,
      confirmButtonText: TipsContent.ok,
      cancelButtonText: TipsContent.cancel,
    }).then(result => {
      /* Read more about isConfirmed, isDenied below */
      if (result.isConfirmed) {
        console.log('ok', p)
        this.breakRelative(p)
      } else if (result.isDismissed) {
        console.log('cancel')
      }
    })
  }

  private breakRelative(p: People) {
    let tableData: any = {};
    let id: number = 0;
    if (this.relativeInfo.get(p.id) == RelativeFlag.father) {
      tableData = { father_id: null }
      id = this._data.id;
    } else if (this.relativeInfo.get(p.id) == RelativeFlag.mother) {
      tableData = { mother_id: null }
      id = this._data.id;
    } else if (this.relativeInfo.get(p.id) == RelativeFlag.son || this.relativeInfo.get(p.id) == RelativeFlag.daughter) {
      id = p.id;
      if (this._data.sex == '男') {
        tableData = { father_id: null }
      } else {
        tableData = { mother_id: null }
      }
    }

    const data: UpdateData = {
      tableName: TableName.people,
      updateData: tableData,
      id
    }

    console.log(data)

    this.eventBus.emit(AppEventType.UPDATE,data)

  }

  onShowFamilyTree(){
    this.store.familyTreeStartPeople.set(this.data)
  }

}
