import { ChangeDetectorRef, Component, effect, Inject, ViewChild } from '@angular/core';
// import { ActivatedRoute } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import Swal from 'sweetalert2';
import * as toastr from 'toastr';

import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { DialogRef } from '@angular/cdk/dialog';
import { People, TipsContent, TableName, RelativeFlag, UpdateData } from '../../app-type';
import { LocalStorgeService } from '../../services/local-storge.service';
import { PeopleSelect } from '../people-select/people-select';
import { FormUtils } from '../../services/formUtils';
import { RelativeInfoComponent } from './relative-info/relative-info.component';
import { AppEventType, EventBus } from '../../services/event.bus';
import { AppStore } from '../../services/app.store';


@Component({
  selector: 'app-relative',
  templateUrl: './relative.component.html',
  styleUrls: ['./relative.component.scss'],
  imports: [PeopleSelect,RelativeInfoComponent]
})
export class RelativeComponent {
  title = '设置基准人员';

  basePeople: People;
  isShowBtnReset: boolean = false;;

  @ViewChild('selectPeopleComponent', { read: PeopleSelect }) peopleSelector!: PeopleSelect;

  constructor(
    @Inject(MAT_DIALOG_DATA) data: People,
    private eventBus:EventBus,
    private store:AppStore,
    private cdr: ChangeDetectorRef) {
    console.log(data)
    this.basePeople = data;
    this.store.relativeBasePeople.set(data)

    effect(()=>{
      const bp = this.store.relativeBasePeople()
      if(bp){
        this.basePeople = bp
        this.cdr.detectChanges()
      }
    })
  }

  ngOnInit() {
    toastr.options.positionClass = 'toast-bottom-center';
  }

  onSelectPeople(p: People) {
    if (FormUtils.isRandomPid(this.basePeople) || FormUtils.isRandomPid(p)) {
      this.setRandomPidRelative(p)
    } else {
      Swal.fire({
        title: TipsContent.confirmRelation,
        confirmButtonText: TipsContent.ok,
        showCancelButton: true,
        cancelButtonText: TipsContent.cancel,
      }).then(result => {
        if (result.isConfirmed) {
          this.setRelative(p);
        }
      })
    }
  }

  private setRandomPidRelative(p: People) {
    Swal.fire({
      title: `该人员是${this.basePeople.name}的？`,
      input: 'radio',
      showCancelButton: true,
      cancelButtonText: TipsContent.cancel,
      inputOptions: {
        [RelativeFlag.father]: '父亲',
        [RelativeFlag.mother]: '母亲',
        [RelativeFlag.son]: '儿子',
        [RelativeFlag.daughter]: '女儿'
      },
      inputValidator: (value) => {
        if (!value) {
          return '请选择关系!'
        }
        return null;
      }
    }).then(res => {
      if (res.isConfirmed) {
        this.setRelative(p, res.value)
      }
    })
  }

  private setRelative(p: People, r: RelativeFlag | null = null) {
    if (!r) {
      r = FormUtils.guessPeopleRelative(this.basePeople, p);
      if (!r) {
        toastr.error('')
        return;
      }
    }
    if (!this.basePeople.pid || !this.basePeople.id || !p.id) return;

    let tableData: any;
    let id: number = 0;
    if (r == RelativeFlag.father) {
      tableData = { father_id: p.pid };
      id = this.basePeople.id;
      this.basePeople.father_id = p.pid;
    } else if (r == RelativeFlag.mother) {
      tableData = { mother_id: p.pid };
      id = this.basePeople.id;
      this.basePeople.mother_id = p.pid;
    } else if (r == RelativeFlag.son || r == RelativeFlag.daughter) {
      id = p.id;
      if (this.basePeople.sex == '男') {
        tableData = { father_id: this.basePeople.pid }
        p.father_id = this.basePeople.pid
      } else {
        tableData = { mother_id: this.basePeople.pid }
        p.mother_id = this.basePeople.pid
      }
    }
    console.log('set relative data', tableData)
    if (id != 0) {
      const data: UpdateData = {
        tableName: TableName.people,
        updateData: tableData,
        id
      }
      this.eventBus.emit(AppEventType.UPDATE,data)
    }
  }
}
