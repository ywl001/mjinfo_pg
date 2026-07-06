import { inject, Type } from "@angular/core";
import Graphic from "@arcgis/core/Graphic";
import MapView from "@arcgis/core/views/MapView";
import { map, Observable } from "rxjs";

import { BaseLayer } from "./base-layer";

import { APP_BASE_HREF } from "@angular/common";
import { AppInjector } from "../../../services/app-injector";
import { GeomUtils } from "../../../services/GeomUtils";
import Point from '@arcgis/core/geometry/Point';
import { InfoComponent } from '../../info-component/info-component';
import { AppEventType } from "../../../services/event.bus";
import { InfowindowData, TableName } from "../../../app-type";
import { Menu } from "../../menu/menu";
import { MarkAttribute } from "../../mark-attribute/mark.attribute";
import { CameraAttribute } from "../../camera-attribute/camera-attribute";

export class CameraLayer extends BaseLayer {

    override priority: number = 10
    override layerName = TableName.camera

    constructor(mapView: MapView) {
        super(mapView)
        // this.baseHref = AppInjector.getInjector().get(APP_BASE_HREF)
    }

    protected override getInitData(): Observable<any[]> {
        return this.api.getFeatures(TableName.camera, this.mapView.extent, this.mapView.scale).pipe(map((res: any) => res.data))
    }

    protected override getSymbol(item: any) {
        return this.symbolService.getCameraSymbol(item.camera_type,12,item.angle) as any
    }

    override onClick(graphic: Graphic, event: __esri.ViewClickEvent): void {
        console.log('camera click')
        super.onClick?.(graphic,event)
        const data: InfowindowData = {
            point: graphic.geometry as Point,
            component: InfoComponent,
            data: graphic
        }
        this.appStore.infoWindowData.set(data)
        // this.eventBus.emit(AppEventType.GET_PEOPLES, { tableName: TableName.mark, id: graphic.attributes.id })
    }

    protected override extentChange(): void {
        this.refresh()
    }

    protected override getIsQueryFeature(): boolean {
        return true
    }

    override getAttributeDialogComponent(): Type<any> {
        return CameraAttribute
    }


}