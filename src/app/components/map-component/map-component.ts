import { InfowindowService } from '../../../../projects/info-window/src/lib/info-window.service';

import { Component, effect, ElementRef, Inject, inject, Injector, signal, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
// import EsriMap from "@arcgis/core/Map";

import { APP_BASE_HREF, CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import esriConfig from "@arcgis/core/config";
import * as reactiveUtils from '@arcgis/core/core/reactiveUtils';
import Extent from "@arcgis/core/geometry/Extent.js";
import TileLayer from "@arcgis/core/layers/TileLayer.js";
import VectorTileLayer from "@arcgis/core/layers/VectorTileLayer.js";
import EsriMap from "@arcgis/core/Map.js";
import MapView from '@arcgis/core/views/MapView';
import { ReplaySubject, Subject } from 'rxjs';
import { LocalStorageKey, TableName } from '../../app-type';
import { AppStore } from '../../services/app.store';
import { ConfigService } from '../../services/config.service';
import { AppEventType, EventBus } from '../../services/event.bus';
import { GeomUtils } from '../../services/GeomUtils';
import { LocalStorgeService } from '../../services/local-storge.service';
import { InfoComponent } from '../info-component/info-component';
import { BuildingLayer } from './layers.ts/building-layer';
import { CameraLayer } from './layers.ts/camera-layer';
import { DynamicLayer } from './layers.ts/dynamic-layer';
import { HouseLayer } from './layers.ts/house-layer';
import { MarksLayer } from './layers.ts/mark-layer';
import { PoliceRoomLayer } from './layers.ts/police-room-layer';
import { VillageLayer } from './layers.ts/village-layer';
import { MapEventManager } from './map-event-manager';
import { SketchManagerService } from './sketch-manager.service';

interface SidePanelData {
  component: any;
  injector: Injector;
}

@Component({
  selector: 'app-map-component',
  templateUrl: `map-component.html`,
  styleUrl: `map-component.scss`,
  imports: [CommonModule, MatButtonModule]
})
export class MapComponent {

  @ViewChild('mapDiv', { static: true }) private mapViewEl!: ElementRef;

  private map!: EsriMap;
  private mapView!: MapView;
  private mapReady$ = new ReplaySubject<void>(1); // 👈 地图初始化完成通知

  showBack = signal(false);

  private buildingLayer!: BuildingLayer;
  private markLayer!: MarksLayer;
  private positionLayer!: DynamicLayer;
  private cameraLayer!: CameraLayer;
  private policeRoomLayer!: PoliceRoomLayer
  private villageLayer!: VillageLayer

  private townExtent!: Extent

  private destroy$ = new Subject<void>();
  private appStore = inject(AppStore)
  private localStorage = inject(LocalStorgeService)

  sidePanelData = signal<SidePanelData | null>(null);

  private imageTileLayer!: TileLayer;
  private imageTileLayer2!: TileLayer;
  private vecTileLayer!: VectorTileLayer;
  private houseLayer!: HouseLayer;

  constructor(
    private eventManager: MapEventManager,
    private sketchManager: SketchManagerService,
    private infoWindow: InfowindowService,
    private configService:ConfigService,
    private dialog: MatDialog,
    private eventBus: EventBus,
    @Inject(APP_BASE_HREF) private baseHref: string
  ) {
    effect(() => {
      const infowIndowData = this.appStore.infoWindowData()
      console.log(infowIndowData)
      if (infowIndowData) {
        console.log('show info window')
        this.infoWindow.open(this.mapView, infowIndowData.point, infowIndowData.component, infowIndowData.data, infowIndowData.isShowBtnClose)
        if(infowIndowData.component === InfoComponent){
          GeomUtils.gotoPoint(this.mapView,infowIndowData.point,this.mapView.scale)
        }
        
      } else {
        this.infoWindow.closeAll()
      }
    })

    console.log(this.baseHref)
    this.eventBus.on(AppEventType.CREATE_GEO_FEATURE, (e) => { this.createGeoFeature(e) })
    this.eventBus.on(AppEventType.CHANGE_LAYER, () => {
      this.imageTileLayer.visible = !this.imageTileLayer.visible
      this.imageTileLayer2.visible = !this.imageTileLayer2.visible
    })
    this.eventBus.on(AppEventType.SELECT_TO_DOWNLOAD, () => {
      this.selectToDownload()
    })
  }

  ngOnInit() {

  }

  async ngAfterViewInit() {
    console.log('after view init')
    this.initializeMap().then(async v => {
      this.eventManager.init(this.mapView);
      this.sketchManager.init(this.mapView)

      // const adminBoundaryData = this.configService.get('adminBoundry')
      // if(adminBoundaryData){
      //   const boundary = GeomUtils.toGeometryAuto(adminBoundaryData) as Polygon
      //   GeomUtils.applyAdminBoundary(this.mapView,boundary)
      //   this.mapView.goTo(boundary.extent)
      // }

      this.villageLayer = new VillageLayer(this.mapView)
      this.map.add(this.villageLayer)

      this.houseLayer = new HouseLayer(this.mapView)
      this.map.add(this.houseLayer)

      this.buildingLayer = new BuildingLayer(this.mapView)
      this.map.add(this.buildingLayer)

      this.markLayer = new MarksLayer(this.mapView)
      this.map.add(this.markLayer)

      this.positionLayer = new DynamicLayer(this.mapView)
      this.map.add(this.positionLayer)

      this.cameraLayer = new CameraLayer(this.mapView)
      this.map.add(this.cameraLayer)

      this.policeRoomLayer = new PoliceRoomLayer(this.mapView)
      this.map.add(this.policeRoomLayer)

      if (this.localStorage.getObject(LocalStorageKey.MAP_EXTENT)) {
        const extent = Extent.fromJSON(this.localStorage.getObject(LocalStorageKey.MAP_EXTENT))
        this.mapView.goTo(extent)
      }

      reactiveUtils.watch(
        () => this.mapView.stationary === true,
        (stationary) => {
          if (stationary) {
            console.log(this.mapView.scale)
            this.eventBus.emit(AppEventType.MAP_EXTENT_CHANGE, this.mapView.extent)
            this.localStorage.setObject(LocalStorageKey.MAP_EXTENT, this.mapView.extent)
          }
        }
      )
    })
  }

  initializeMap(): Promise<any> {
    esriConfig.assetsPath = new URL('assets/arcgis', document.baseURI).href;

    const container = this.mapViewEl.nativeElement;


    // const basemap = new Basemap({
    //   baseLayers: [
    //     this.vecTileLayer,
    //   ],
    //   title: "basemap",
    //   id: "basemap"
    // });

    this.map = new EsriMap({
      // basemap: basemap
    })

    this.vecTileLayer = new VectorTileLayer({ url: this.configService.get('vecmapUrl') })
    this.map.add(this.vecTileLayer)

    this.imageTileLayer = new TileLayer({ url: this.configService.get('imageMapUrl')})

    this.map.add(this.imageTileLayer)
    this.imageTileLayer.visible = false;

    this.imageTileLayer2 = new TileLayer({ url: this.configService.get('patchImageMapUrl')})

    this.map.add(this.imageTileLayer2)
    this.imageTileLayer2.visible = false;

    const limitExtent = new Extent({
      xmin: 112.384049,
      ymin: 34.814495,
      xmax: 112.614444,
      ymax: 34.921371,
      spatialReference: { wkid: 4326 }
    });

    this.mapView = new MapView({
      map: this.map,
      container: container,
      extent: limitExtent,
      // constraints: {
      //   geometry: limitExtent,
      //   minScale: 500,
      //   maxScale: 50000
      // }
    });

    this.mapView.ui.remove('zoom');
    this.mapView.ui.remove('attribution');

    console.log('map is ready')
    return this.mapView.when();
  }

  selectToDownload() {
    this.sketchManager.startCreate('rectangle', this.positionLayer)
  }

  private createGeoFeature(tableName: TableName) {
    const layerMap = new Map<string, any>([
      [TableName.mark, { layer: this.markLayer, type: 'point' }],
      [TableName.camera, { layer: this.cameraLayer, type: 'point' }],
      [TableName.police_room, { layer: this.policeRoomLayer, type: 'point' }],
      [TableName.house, { layer: this.houseLayer, type: 'polygon' }],
      [TableName.building, { layer: this.buildingLayer, type: 'polygon' }],
    ])

    const layer = layerMap.get(tableName).layer
    const type = layerMap.get(tableName).type

    this.sketchManager.startCreate(type, layer)
  }


  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.map.layers.forEach(item => item.destroy())

    this.eventBus.clearAll()
  }
}
