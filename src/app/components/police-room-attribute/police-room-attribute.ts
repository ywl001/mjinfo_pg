import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Inject } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatListModule, MatSelectionListChange } from '@angular/material/list';
import * as geometryEngine from "@arcgis/core/geometry/geometryEngine.js";
import Polygon from '@arcgis/core/geometry/Polygon';
import { AppStore } from '../../services/app.store';
import { GeomUtils } from '../../services/GeomUtils';
import { FormUtils } from '../../services/formUtils';
import Point from '@arcgis/core/geometry/Point';
import { ApiService } from '../../services/api.service';


@Component({
  selector: 'app-attribute-dialog',
  templateUrl: './police-room-attribute.html',
  styleUrl: './police-room-attribute.scss',
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatListModule
  ],
})
export class PoliceRoomAttribute {

  title = ''
  rows: number = 0;
  selectedVillages: any[] | undefined;
  form: FormGroup;
  villages!: any[] | null;

  include_villages: number[] = []

  private town: string | null = null;

  constructor(
    private fb: FormBuilder,
    private store: AppStore,
    private dialogRef: MatDialogRef<PoliceRoomAttribute>,
    private cdr: ChangeDetectorRef,
    private api: ApiService,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {

    this.form = this.fb.group({
      name: [data?.name || '', Validators.required],
      summary: [data?.summary || ''],
    });
    console.log(data)
    if (data.include_villages) {
      this.include_villages = JSON.parse(this.data.include_villages)
    }

    this.getTownAndVillages()
  }

  getTownAndVillages() {
    const point = this.data.point as Point
    this.api.matchTown(point).subscribe(res => {
      const data: any = res.data
      this.town = data.town
      this.villages = data.villages

      //初始化选择

      if (this.include_villages?.length) {
        this.selectedVillages = this.villages?.filter((v: any) =>
          this.include_villages!.includes(v.id)
        );
        console.log(this.selectedVillages)
      }
      this.cdr.markForCheck()
    })
  }

  onVillageChange(event: MatSelectionListChange) {
    this.selectedVillages = event.source.selectedOptions.selected.map(opt => opt.value);
    console.log(this.selectedVillages)
  }

  onConfirm() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    let newData: any = { ...this.form.value };

    if (this.selectedVillages) {
      const villageIds = this.selectedVillages?.map(v => v.id);
      const outline = this.getVillagesPolygon(villageIds);
      this.store.villagesOutline.set(outline)
      const villages_outline = outline ? GeomUtils.toMariaDB(outline) : null
      newData = { ...newData, include_villages: villageIds, villages_outline };
    }
    newData = { ...newData, town: this.town }

    const change = FormUtils.getChangedFields(newData, this.data)

    console.log('changes:', change)
    this.dialogRef.close(change)
  }

  onCancel() {
    this.dialogRef.close(null);
  }


  private getVillagesPolygon(villageIds: number[]) {
    if (!villageIds.length) {
      this.store.villagesOutline.set(null)
      return null;
    }
    const polygons = villageIds
      .map(id => this.villages?.find(v => v.id === id))
      .map(v => GeomUtils.toGeometryAuto(v.shape))

    console.log(polygons)

    const mergedGeometry = geometryEngine.union(polygons as Polygon[]) as Polygon;

    this.store.villagesOutline.set(mergedGeometry)

    // mergedGeometry.rings 可能是二维数组：多个不连通的 ring
    // 判断是否有多面
    if (!mergedGeometry.rings || mergedGeometry.rings.length === 0) return null;

    return mergedGeometry
  }
}
