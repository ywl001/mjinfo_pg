import MapView from "@arcgis/core/views/MapView";
import { map, Observable } from "rxjs";

import { Type } from "@angular/core";
import { TableName } from "../../../app-type";
import { AppEventType } from "../../../services/event.bus";
import { GeomUtils } from "../../../services/GeomUtils";
import { ColorPlan } from "../../../services/symbol.service";
import { BuildingAttribute } from "../../building-attribute/building-attribute";
import { BaseLayer } from "./base-layer";

export class BuildingLayer extends BaseLayer {

    override getInitData(): Observable<any[]> {
        return this.api.getFeatures(TableName.building, this.mapView.extent).pipe(map((res: any) => res.data))
    }
    
    protected override getSymbol(data: any): any {
        const { fontSize} = this.getNameSize(data)
        return this.symbolService.getFillSymbol(data.display_name, ColorPlan.light_blue, fontSize, 0, 0, -data.angle, 1)
    }

    protected override getIsQueryFeature(): boolean {
        return this.mapView.scale <= 4000 
    }

    override layerName = TableName.building


    constructor(mapview: MapView) {
        super(mapview)
    }

    protected override extentChange(): void {
        this.refresh()
    }


    override onClick(graphic: __esri.Graphic, event: __esri.ViewClickEvent): void {
        console.log(graphic.attributes.id)
        super.onClick?.(graphic,event)
        // this.selectedGraphic = graphic;
        this.appStore.selectedBuilding.set(graphic.attributes)
        this.eventBus.emit(AppEventType.GET_PEOPLES, { tableName: TableName.building, id: graphic.attributes.id })
    }

    override onDoubleClick(graphic: __esri.Graphic, event: __esri.ViewDoubleClickEvent): void {
        // console.log()
    }

    override onRightClick(graphic: __esri.Graphic, event: __esri.ViewClickEvent): void {
        console.log('building layer right click')
    }

    private getNameSize(data: any) {
        const scale = this.mapView.scale;
        // console.log('map scale:',scale)
        const sizeMap = [
            { max: 250, size: 24 },
            { max: 500, size: 16 },
            { max: 1000, size: 12 },
            { max: 2000, size: 10 },
            { max: 4000, size: 8 },
        ];
        const fontSize = sizeMap.find(item => scale <= item.max)?.size || 8;
        const offsetX = -(data.display_name?.length * fontSize / 2) * Math.cos(data.angle * Math.PI / 180);
        const offsetY = -(data.display_name?.length * fontSize / 2) * Math.sin(data.angle * Math.PI / 180);
        return { fontSize, offsetX, offsetY }
    }

    override getAttributeDialogComponent(): Type<any> {
        return BuildingAttribute
    }

}