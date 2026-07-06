import { effect, runInInjectionContext, Type } from "@angular/core";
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
import { MarkAttribute } from "../../mark-attribute/mark.attribute";

export class MarksLayer extends BaseLayer {

    override priority: number = 10
    override layerName = TableName.mark
    private preGraphic!: Graphic
    private baseHref: string

    filterExtra:string[] = []


    constructor(mapView: MapView) {
        super(mapView)
        this.baseHref = AppInjector.getInjector().get(APP_BASE_HREF)
        runInInjectionContext(AppInjector.getInjector(), () => {
            effect(() => {
                this.filterExtra = this.appStore.markSymbolFilter()
                this.refresh()
            });
        })
    }

    protected override getInitData(): Observable<any[]> {
        const extra = {symbol:this.filterExtra}
        return this.api.getFeatures(TableName.mark, this.mapView.extent, this.mapView.scale,extra).pipe(map((res: any) => res.data))
    }

    protected override getSymbol(item: any) {
        const name: string = item.name;
        return this.symbolService.getPointSymbol(item.symbol, name, 14, 7, 0, 9) as any
    }

    override onClick(graphic: Graphic, event: __esri.ViewClickEvent): void {
        console.log('mark click', graphic.geometry)
        super.onClick?.(graphic, event)
        const data: InfowindowData = {
            point: graphic.geometry as Point,
            component: InfoComponent,
            data: graphic
        }
        this.appStore.infoWindowData.set(data)
        this.eventBus.emit(AppEventType.GET_PEOPLES, { tableName: TableName.mark, id: graphic.attributes.id })
    }

    protected override extentChange(): void {
        this.refresh()
    }

    protected override getIsQueryFeature(): boolean {
        return true
    }

    override getAttributeDialogComponent(): Type<any> {
        return MarkAttribute
    }

}