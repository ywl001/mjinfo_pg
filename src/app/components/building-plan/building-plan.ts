import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnInit,
  ViewChild,
  ViewContainerRef
} from '@angular/core';
import { RoomComponent } from './room/room.component';
import { Building, BuildingPlanData, People, SortType } from '../../app-type';
import { DragDropModule } from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-building-plan',
  templateUrl: './building-plan.html',
  imports: [DragDropModule],
  styleUrls: ['./building-plan.scss']
})
export class BuildingPlan implements OnInit {
  // ====== 视图绑定属性 ======
  @ViewChild('bgCanvas', { static: true }) bgCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('roomContainer', { static: true, read: ViewContainerRef }) roomContainer!: ViewContainerRef;
  @ViewChild('root', { static: true }) root!: ElementRef<HTMLElement>;

  /** 标题文本 */
  title!: string;

  /** 标题栏高度 */
  height_title = 50;

  /** 房间容器宽高 */
  width_roomContainer = 0;
  height_roomContainer = 0;

  /** 建筑及人员信息 */
  peoples: People[] = [];
  peopleMap: Map<string, People[]> = new Map();
  rooms: RoomComponent[] = [];

  close: EventEmitter<void> = new EventEmitter()
  clickRoom: EventEmitter<any> = new EventEmitter()

  /** 计算属性：外层容器宽高 */
  get width_rootDiv() {
    return Math.min(this.width_roomContainer + 10, this.widthHome * 10 + 20);
  }
  get height_rootDiv() {
    return Math.min(513, this.height_roomContainer + this.height_title + 32);
  }

  // ====== 构造函数注入 ======
  constructor(private cdr: ChangeDetectorRef) { }

  ngOnInit(): void { }

  // ====== 楼栋参数 ======
  countFloor = 0;
  // countUnit = 0;
  // countHomes = 0;
  units: number[] = [];
  sortType: SortType = SortType.lianxu;

  // ====== UI 参数配置 ======
  widthHome = 90;
  heightUnitText = 50;
  height_roomNumber = 25;
  height_roomName = 40;
  fontsize_roomNumber = 16;
  fontsize_unitText = 24;
  paddingPlan_left = 0;
  paddingPlan_right = 0;
  paddingPlan_top = 0;
  paddingPlan_bottom = 0;

  // ====== 输入数据 ======
  private _building!: Building;
  public get building(): Building {
    return this._building;
  }
  public set building(value: Building) {
    this.rooms = [];
    if (!value.count_floor || !value.units || !value.sort_type) {
      throw new Error('Building 参数不完整');
    }
    this._building = value;
    this.countFloor = value.count_floor;
    // this.countUnit = value.count_unit;
    // this.countHomes = value.count_home;
    this.units = value.units
    this.sortType = value.sort_type;

    this.width_roomContainer = this.getRoomContainerWidth();
    this.height_roomContainer = this.getRoomContainerHeight();
  }

  @Input()
  set data(value: BuildingPlanData) {
    this.building = value.building;
    this.peoples = this.mapPeopleByRoom(value.peoples);
    this.title = `${this.building.name} 平面图`;
    this.renderPlan();
  }

  // ============================================================
  //                       数据处理逻辑
  // ============================================================

  /** 按房间号整理人员 */
  private mapPeopleByRoom(peoples: People[]): People[] {
    this.peopleMap.clear();
    const result: People[] = [];

    for (const p of peoples) {
      if (!p.room_number) continue;
      if (!this.peopleMap.has(p.room_number)) {
        this.peopleMap.set(p.room_number, []);
        result.push(p);
      }
      this.peopleMap.get(p.room_number)!.push(p);
    }

    return result;
  }

  /** 创建 RoomComponent 并绑定数据 */
  private createRoom(data: any): RoomComponent {
    const componentRef = this.roomContainer.createComponent(RoomComponent);
    const room = componentRef.instance as RoomComponent;
    room.data = data;
    room.roomClick.subscribe(data => this.clickRoom.emit(data))
    return room;
  }

  // ============================================================
  //                       平面图绘制逻辑
  // ============================================================

  private renderPlan(): void {
    this.roomContainer?.clear();
    this.drawPlanBg();

    this.peoples.forEach(p => {
      if (!p.room_number) return;

      const room = this.createRoom({ roomName: p.name, roomNumber: p.room_number });
      room.peoples = this.peopleMap.get(p.room_number)!;

      room.sizeChagne.subscribe(size => {
        const position = this.getRoomPosition(this.sortType, p.room_number!, size);
        room.x = position.x;
        room.y = position.y;
      });
    });

    this.cdr.detectChanges();
  }

  private drawPlanBg(): void {
    if (!this.bgCanvas) return;

    const canvas = this.bgCanvas.nativeElement;
    canvas.width = this.getRoomContainerWidth();
    canvas.height = this.getRoomContainerHeight();

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const topSpace = this.paddingPlan_top + this.heightUnitText;
    const roomHeight = this.height_roomNumber + this.height_roomName;

    ctx.beginPath();

    // 横线
    for (let i = 0; i < this.countFloor; i++) {
      ctx.moveTo(0, roomHeight * i + topSpace);
      ctx.lineTo(w, roomHeight * i + topSpace);
      ctx.moveTo(0, roomHeight * i + topSpace + this.height_roomNumber);
      ctx.lineTo(w, roomHeight * i + topSpace + this.height_roomNumber);
    }

    // 竖线
    let totalHomes = this.units.reduce((a, b) => a + b, 0);
    for (let i = 1; i < totalHomes; i++) {
      ctx.moveTo(this.paddingPlan_left + this.widthHome * i, topSpace);
      ctx.lineTo(this.paddingPlan_left + this.widthHome * i, h);
    }

    ctx.lineWidth = 1;
    ctx.stroke();

    // 单元分割线
    ctx.beginPath();
    let xOffset = 0;
    for (let i = 0; i < this.units.length - 1; i++) {
      xOffset += this.units[i] * this.widthHome;
      ctx.moveTo(this.paddingPlan_left + xOffset, 0);
      ctx.lineTo(this.paddingPlan_left + xOffset, h);
    }
    ctx.lineWidth = 2;
    ctx.stroke();

    // 房号与单元文字
    ctx.font = `${this.fontsize_roomNumber}px Microsoft YaHei`;
    for (let i = 0; i < this.countFloor; i++) {
      let offsetX = 0;
      for (let j = 0; j < this.units.length; j++) {
        const homes = this.units[j];
        for (let k = 0; k < homes; k++) {
          const roomNumber =
            this.sortType == SortType.lianxu
              ? `${j + 1}-${(i + 1) + (offsetX + k + 1 + '').padStart(2, '0')}`
              : `${j + 1}-${i + 1}${(k + 1 + '').padStart(2, '0')}`;

          const fontWidth = this.getTextWidth(roomNumber, this.fontsize_roomNumber);
          const x = this.paddingPlan_left + (offsetX + k) * this.widthHome + (this.widthHome - fontWidth) / 2;
          const y =
            (this.countFloor - i) * roomHeight +
            topSpace -
            this.height_roomName -
            (this.height_roomNumber - this.fontsize_roomNumber) / 2;
          ctx.fillText(roomNumber, x, y);
        }
        offsetX += homes;
      }
    }

    // 单元标题
    ctx.font = `${this.fontsize_unitText}px Microsoft YaHei`;
    xOffset = 0;
    for (let i = 0; i < this.units.length; i++) {
      const t = `${this.SectionToChinese((i + 1).toString())}单元`;
      const tWidth = this.getTextWidth(t, this.fontsize_unitText);
      const widthUnit = this.widthHome * this.units[i];
      const x = xOffset + (widthUnit - tWidth) / 2 + this.paddingPlan_left;
      const y = (this.heightUnitText - this.fontsize_unitText) / 2 + this.fontsize_unitText;
      ctx.fillText(t, x, y);
      xOffset += widthUnit;
    }
  }

  private getRoomPosition(sortType: SortType, roomNumber: string, size: { w: number; h: number }) {
    let x = 0;
    let y = 0;
    const roomHeight = this.height_roomNumber + this.height_roomName;

    if (sortType == SortType.lianxu) {
      let roomNo,floorNo
      if (!roomNumber.includes('-')) {
        // 连续房号，老逻辑
        roomNo = parseInt(roomNumber.slice(-2));      // 后两位是房号
        floorNo = parseInt(roomNumber.slice(0, -2));  // 前面的数字是楼层
      } else {
        // 单元号房间，按照单元号逻辑计算
        const [unitStr, rest] = roomNumber.split('-');
        floorNo = parseInt(rest.slice(0, -2));
        roomNo = parseInt(rest.slice(-2));
      }
      x = this.paddingPlan_left + (roomNo - 1) * this.widthHome + (this.widthHome - size.w) / 2;
      y = this.getRoomContainerHeight() - (floorNo - 1) * roomHeight - (size.h + 10);
      
    } else {
      const [unitStr, rest] = roomNumber.split('-');
      const unitNo = parseInt(unitStr);
      const floorNo = parseInt(rest.slice(0, -2));
      const roomNo = parseInt(rest.slice(-2));

      // 根据 units 数组计算该单元起始偏移量
      const offset = this.units.slice(0, unitNo - 1).reduce((a, b) => a + b, 0);
      x =
        this.paddingPlan_left +
        (offset + roomNo - 1) * this.widthHome +
        (this.widthHome - size.w) / 2;
      y = this.getRoomContainerHeight() - (floorNo - 1) * roomHeight - (size.h + 10);
    }

    return { x, y };
  }

  private getRoomContainerWidth(): number {
    const totalHomes = this.units.reduce((a, b) => a + b, 0);
    return totalHomes * this.widthHome + this.paddingPlan_left + this.paddingPlan_right;
  }

  private getRoomContainerHeight(): number {
    return (
      this.countFloor * (this.height_roomNumber + this.height_roomName) +
      this.heightUnitText +
      this.paddingPlan_top +
      this.paddingPlan_bottom
    );
  }

  private getTextWidth(text: string, fontSize: number, fontFamily = 'Microsoft YaHei'): number {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    ctx.font = `${fontSize}px ${fontFamily}`;
    const metrics = ctx.measureText(text);
    return metrics.width;
  }

  /** 数字转中文数字 */
  private SectionToChinese(num: string): string {
    const AA = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const BB = ['', '十', '百', '千', '万', '亿', '点', ''];
    if (!/^\d*(\.\d*)?$/.test(num)) return 'NaN';

    const a = num.replace(/^0+/, '').split('.');
    let k = 0;
    let re = '';
    for (let i = a[0].length - 1; i >= 0; i--) {
      switch (k) {
        case 0: re = BB[7] + re; break;
        case 4:
          if (!new RegExp('0{4}\\d{' + (a[0].length - i - 1) + '}$').test(a[0])) re = BB[4] + re;
          break;
        case 8: re = BB[5] + re; BB[7] = BB[5]; k = 0; break;
      }
      if (a[0][i] !== '0') re = AA[parseInt(a[0][i])] + BB[k % 4] + re;
      k++;
    }
    return re;
  }

  // ============================================================
  //                  预留窗口交互接口（可选）
  // ============================================================

  onClose(): void {
    // TODO: emit close event
    this.close.emit()
  }

  onMinimize(): void {
    // TODO: change to minimized view

  }

  onMaximize(): void {
    // TODO: toggle fullscreen / restore
    console.log('max size')
    if (!this.root) return;

    // 浏览器可视区
    const maxW = window.innerWidth - 20;  // 留一点边距
    const maxH = window.innerHeight - 20;

    // 根据平面图内容计算宽高
    const desiredW = this.width_roomContainer + 20; // padding + 边框
    const desiredH = this.height_roomContainer + this.height_title + 20; // title + padding

    // 取浏览器可视区和内容大小最小值
    const finalW = Math.min(maxW, desiredW);
    const finalH = Math.min(maxH, desiredH);

    this.root.nativeElement.style.width = `${finalW}px`;
    this.root.nativeElement.style.height = `${finalH}px`;
  }
}
