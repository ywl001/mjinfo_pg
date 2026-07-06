import { Type } from "@angular/core";
import Graphic from "@arcgis/core/Graphic";
import MapView from "@arcgis/core/views/MapView";
import { map, Observable } from "rxjs";

import { BaseLayer } from "./base-layer";

import { APP_BASE_HREF } from "@angular/common";
import Point from '@arcgis/core/geometry/Point';
import { InfowindowData, TableName } from "../../../app-type";
import { AppInjector } from "../../../services/app-injector";
import { AppEventType } from "../../../services/event.bus";
import { GeomUtils } from "../../../services/GeomUtils";
import { InfoComponent } from '../../info-component/info-component';
import { PoliceRoomAttribute } from "../../police-room-attribute/police-room-attribute";

export class PoliceRoomLayer extends BaseLayer {

    override priority: number = 10
    override layerName = TableName.police_room


    constructor(mapView: MapView) {
        super(mapView)
        // this.baseHref = AppInjector.getInjector().get(APP_BASE_HREF)
        this.dataLoaded$.subscribe(x=>{
            console.log(x)
        })
    }

    protected override getInitData(): Observable<any[]> {
        return this.api.getFeatures(TableName.police_room, this.mapView.extent).pipe(map((res: any) => res.data))
    }

    protected override getSymbol(item: any) {
        const name: string = item.name;
        return this.symbolService.getPointSymbol('警务室', name, 24, 12, 0, 12) as any
    }

    override onClick(graphic: Graphic, event: __esri.ViewClickEvent): void {
        console.log('police room click',graphic.geometry)
        super.onClick?.(graphic,event)
        const data: InfowindowData = {
            point: graphic.geometry as Point,
            component: InfoComponent,
            data: graphic
        }
        this.appStore.infoWindowData.set(data)
        this.eventBus.emit(AppEventType.GET_PEOPLES, { tableName: TableName.police_room, id: graphic.attributes.id })
        // console.log(graphic.attributes.villages_outline)
        if(graphic.attributes.villages_outline){
            const outline = GeomUtils.toGeometryAuto(graphic.attributes.villages_outline)
            this.appStore.villagesOutline.set(outline)
        }else{
            this.appStore.villagesOutline.set(null)
        }
    }

    protected override extentChange(): void {
        this.refresh()
    }

    protected override getIsQueryFeature(): boolean {
       return true
    }

    override getAttributeDialogComponent(): Type<any> {
        return PoliceRoomAttribute
    }

}