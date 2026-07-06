import MapView from "@arcgis/core/views/MapView";
import { map, Observable } from "rxjs";

import { Type } from "@angular/core";
import Polygon from "@arcgis/core/geometry/Polygon";
import Graphic from "@arcgis/core/Graphic";
import { InfowindowData, TableName } from "../../../app-type";
import { AppEventType } from "../../../services/event.bus";
import { ColorPlan } from "../../../services/symbol.service";
import { HouseAttribute } from "../../house-attribute/house-attribute";
import { InfoComponent } from "../../info-component/info-component";
import { BaseLayer } from "./base-layer";

export class HouseLayer extends BaseLayer {
    hoverTimer: any;

    private fontSize = 0;

    override getInitData(): Observable<any[]> {
        return this.api.getFeatures(TableName.house, this.mapView.extent).pipe(map((res: any) => res.data))
    }

    protected override getSymbol(data: any): any {
        //无人居住的房子
        if (data.resident_count == null || data.resident_count == 0 || data.resident_count == 'null') {
            return this.symbolService.getFillSymbol(data.name, ColorPlan.black_gray, this.fontSize, 0, 0, -data.angle, 1)
        }
        //特殊人员居住的房子
        if (data.focus_code) {
            const colorPlan = this.getFocusColorPlan(data.focus_code);
            return this.symbolService.getFillSymbol(data.name, colorPlan, this.fontSize, 0, 0, -data.angle, 1)
        }
        //正常颜色
        return this.symbolService.getFillSymbol(data.name, ColorPlan.light_blue, this.fontSize, 0, 0, -data.angle, 1)
    }

    protected override getIsQueryFeature(): boolean {
        return this.mapView.scale <= 2000
    }

    override layerName = TableName.house;


    constructor(mapview: MapView) {
        super(mapview)
    }


    private getFontSize() {
        const scale = this.mapView.scale;
        // console.log('map scale:',scale)
        const sizeMap = [
            { max: 250, size: 24 },
            { max: 500, size: 16 },
            { max: 1000, size: 12 },
            { max: 2000, size: 8 },
        ];
        const fontSize = sizeMap.find(item => scale <= item.max)?.size || 8;
        return fontSize
    }

    protected override extentChange(): void {
        this.fontSize = this.getFontSize()
        this.refresh()
    }


    override onClick(graphic: __esri.Graphic, event: __esri.ViewClickEvent): void {
        super.onClick?.(graphic, event)
        console.log(graphic)

        super.onClick?.(graphic, event)
        const data: InfowindowData = {
            point: (graphic.geometry as Polygon).centroid,
            component: InfoComponent,
            data: graphic
        }
        this.appStore.infoWindowData.set(data)

        this.eventBus.emit(AppEventType.GET_PEOPLES, { tableName: TableName.house, id: graphic.attributes.id })
    }

    override onDoubleClick(graphic: __esri.Graphic, event: __esri.ViewDoubleClickEvent): void {
    }

    override onRightClick(graphic: __esri.Graphic, event: __esri.ViewClickEvent): void {
        console.log('town layer right click')

    }

    override getAttributeDialogComponent(): Type<any> {
        return HouseAttribute
    }

    private highlightSymbol(g: Graphic) {
        if (!(g as any)._originalSymbol) {
            (g as any)._originalSymbol = (g.symbol as any).clone();
        }
        const data = g.attributes;
        const newSymbol = this.symbolService.getFillSymbol(data.name, ColorPlan.orange_white, this.fontSize, 0, 0, -data.angle, 1) as any
        g.symbol = newSymbol
    }

    private clearHightlight(g: Graphic) {
        // console.log('out', g.attributes.name)
        if ((g as any)._originalSymbol) {
            g.symbol = (g as any)._originalSymbol;
            delete (g as any)._originalSymbol;
        }
    }

    private getFocusColorPlan(focusCode: number = 1) {
        switch (focusCode) {
            case 1:
                return ColorPlan.misty_rose
            case 2:
                return ColorPlan.light_green
            case 3:
                return ColorPlan.light_pink
            case 4:
                return ColorPlan.orange_white
            case 5:
                return ColorPlan.white_blue
            default:
                return ColorPlan.light_yellow
        }
    }

}