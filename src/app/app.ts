import { AsyncPipe } from '@angular/common';
import { ChangeDetectorRef, Component, ComponentRef, effect, inject, signal, ViewChild, ViewContainerRef, Type } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable } from 'rxjs';
import { BuildingPlanData, People, SearchData, SearchType, TableName } from './app-type';
import { AuthDialog } from './components/auth-dialog/auth-dialog';
import { BuildingPlan } from './components/building-plan/building-plan';
import { FamilyChart } from './components/family-chart/family-chart';
import { ImportDataComponent } from "./components/import-data/import-data";
import { LayerConfigDialog } from './components/layer-config-dialog';
import { MapComponent } from "./components/map-component/map-component";
import { PeopleListComponent } from './components/people-list/people-list.component';
import { Search } from "./components/search/search";
import { WindowContainer } from './components/window-container/window-container';
import { AppController } from './services/app-controller';
import { AppStore } from './services/app.store';
import { AppEventType, EventBus } from './services/event.bus';
import { LoadingService } from './services/loading.service';
import { SymbolManager } from './components/symbol-manager/symbol-manager';
import { IconButton } from "./components/icon-button/icon-button";


@Component({
  selector: 'app-root',
  imports: [MapComponent, PeopleListComponent, IconButton,Search, MatProgressSpinnerModule, AsyncPipe, FamilyChart, WindowContainer, IconButton],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  onShowFocusPeople() {
    console.log('show focus people')
    this.eventBus.emit(AppEventType.GET_FOCUS_PEOPLES,this.appStore.user()?.id)
  }
  tipLabel: any = null;


  onSymbolManger() {
    this.dialog.open(SymbolManager)
  }
  onSetting() {
    this.dialog.open(LayerConfigDialog, { height: '90hv', width: '80%' })
  }
  onImportPeople() {
    this.dialog.open(ImportDataComponent, { data: { target_table: TableName.building } })
  }

  onCreateGeoFeature(e: string) {
    this.eventBus.emit(AppEventType.CREATE_GEO_FEATURE, e as TableName)
  }

  onChangeLayer() {
    this.eventBus.emit(AppEventType.CHANGE_LAYER)
  }
  onLogin() {
    this.dialog.open(AuthDialog)
  }
  onLogout() {
    this.appStore.isLogin.set(false)
    this.appStore.user.set(null)
  }

  onDownloadMap() {
    this.eventBus.emit(AppEventType.SELECT_TO_DOWNLOAD)
  }
  protected title = 'mjinfo_mysql';
  appStore = inject(AppStore)

  isLogin = false

  btnWidth = '60px'

  isShowPeople = signal(false)

  private _peoples: People[] = [];
  public get peoples(): People[] {
    return this._peoples;
  }
  public set peoples(value: People[]) {
    this._peoples = value;
    this.isShowPeople.set(this.peoples && this.peoples.length > 0)
    this.cdr.detectChanges()
  }

  @ViewChild('dynamicContainer', { read: ViewContainerRef, static: true })
  container!: ViewContainerRef;
  private buildingPlanRef?: ComponentRef<BuildingPlan>;

  loading$: Observable<boolean>;
  private loadingService: LoadingService = inject(LoadingService)
  //全局数据获取控制器，初始化就好
  private httpController: AppController = inject(AppController)

  private eventBus: EventBus = inject(EventBus)

  private cdr: ChangeDetectorRef = inject(ChangeDetectorRef)
  private dialog = inject(MatDialog)

  constructor() {
    this.loading$ = this.loadingService.loading$;

    effect(() => {
      this.peoples = this.appStore.peoples()
    })

    effect(() => {
      this.isLogin = this.appStore.isLogin()
    })

    effect(() => {
      const planData = this.appStore.buildingPlan()
      if (planData) {
        this.openBuildingPlan(planData)
      } else {
        this.closeBuildingPlan()
      }
    })

    this.eventBus.on(AppEventType.CLICK_BLANK_MAP, e => {
      this.isShowPeople.set(false)
      this.appStore.infoWindowData.set(null)
      this.appStore.buildingPlan.set(null)
    })

    this.eventBus.on(AppEventType.SHOW_TIP_LABLE, e => {
      console.log(e)
      this.tipLabel = e
      this.cdr.detectChanges()
    })
  }

  onSearch(e: SearchData) {
    console.log('search', e)
    if (e.searchType === SearchType.people) {
      this.eventBus.emit(AppEventType.SEARCH_PEOPLES, e)
    } else {
      this.eventBus.emit(AppEventType.SEARCH_POSITIONS, e)
    }
  }

  openBuildingPlan(data: BuildingPlanData) {
    // 清空之前的
    this.container.clear();

    // 动态创建组件
    this.buildingPlanRef = this.container.createComponent(BuildingPlan);

    // 设置数据
    this.buildingPlanRef.instance.data = data;

    this.buildingPlanRef.instance.close.subscribe(res => {
      this.closeBuildingPlan()
    })

    this.buildingPlanRef.instance.clickRoom.subscribe(res => {
      this.peoples = this.appStore.peoples().filter(p => p.room_number == res.roomNumber)
    })
  }

  closeBuildingPlan() {
    this.container.clear();
    this.buildingPlanRef = undefined;
  }


  // 父组件
  onClose() {
    console.log('窗口关闭');
    // this.showWindow = false;
    this.appStore.familyTreeData.set(null)
  }

  onMinimize() {
    console.log('最小化');
    // 可隐藏或移到任务栏
  }
}
