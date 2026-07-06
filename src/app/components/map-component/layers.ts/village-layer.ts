import { map, Observable } from "rxjs";

import { TableName } from "../../../app-type";
import { GeomUtils } from "../../../services/GeomUtils";
import { ColorPlan } from "../../../services/symbol.service";
import { BaseLayer } from "./base-layer";

export class VillageLayer extends BaseLayer {

    override layerName = TableName.village

    private fontSize: number = 0

    override getInitData(): Observable<any[]> {
        console.log('village')
        return this.api.getFeatures(TableName.village, this.mapView.extent).pipe(map((res: any) => res.data))
    }

    protected override getSymbol(data: any): any {
        if(this.fontSize === 0){
            this.fontSize = this.getFontSize()
        }
        return this.symbolService.getFillSymbol(data.name, ColorPlan.light_blue, this.fontSize, 0, 0, 0, 1)
    }

    protected override getIsQueryFeature(): boolean {
        return true
    }

    protected override extentChange(): void {
        this.fontSize = 0;
        this.refresh()
    }


    override onClick(graphic: __esri.Graphic, event: __esri.ViewClickEvent): void {
        console.log(graphic.attributes)
        super.onClick?.(graphic, event)
        // this.selectedGraphic = graphic;
        // this.appStore.selectedBuilding.set(graphic.attributes)
        // this.eventBus.emit(AppEventType.GET_PEOPLES, { tableName: TableName.building, id: graphic.attributes.id })
    }

    private getFontSize() {
        const scale = this.mapView.scale;
        const minSize = 4;
        const sizeMap = [
            { max: 250, size: minSize + 40 },
            { max: 500, size: minSize + 36 },
            { max: 1000, size: minSize + 32 },
            { max: 2000, size: minSize + 28 },
            { max: 4000, size: minSize + 24 },
            { max: 8000, size: minSize + 20 },
            { max: 16000, size: minSize + 14 },
            { max: 32000, size: minSize + 10 },
            { max: 64000, size: minSize + 8 },
            { max: 128000, size: minSize + 4 },
            { max: 256000, size: minSize + 2 },
            { max: 512000, size: minSize },
        ];
        const fontSize = sizeMap.find(item => scale <= item.max)?.size || 8;
        return fontSize
    }

}