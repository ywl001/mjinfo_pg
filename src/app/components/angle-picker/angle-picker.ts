import { Component, Input, Output, EventEmitter, ElementRef, AfterViewInit, ViewChild, HostListener, ChangeDetectorRef, SimpleChanges, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { House } from '../../app-type';
import { HouseAttribute } from '../house-attribute/house-attribute';

@Component({
  selector: 'app-angle-picker',
  templateUrl: './angle-picker.html',
  styleUrl: './angle-picker.scss'
})
export class AnglePicker implements AfterViewInit {

  @Input() initialAngle = 0;               // 初始角度
  @Output() angleChanged = new EventEmitter<number>();

  @ViewChild('container', { static: true }) container!: ElementRef<HTMLDivElement>;

  angle: number = 0;                               // 当前角度
  private dragging = false;                // 是否拖动中
  private centerX = 0;
  private centerY = 0;

  constructor(private cdr: ChangeDetectorRef,
    @Inject(MAT_DIALOG_DATA) private data: number,
    private dialogRef: MatDialogRef<AnglePicker>,
  ) {
    this.angle = data
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['initialAngle'] && !this.dragging) {
      this.angle = changes['initialAngle'].currentValue;
    }
  }

  ngAfterViewInit() {
    this.calculateCenter();
  }

  private calculateCenter() {
    const rect = this.container.nativeElement.getBoundingClientRect();
    this.centerX = rect.left + rect.width / 2;
    this.centerY = rect.top + rect.height / 2;
  }

  /** 鼠标按下开始拖动 */
  onMouseDown(event: MouseEvent) {
    event.preventDefault();
    this.dragging = true;
    this.calculateCenter(); // 每次拖动前更新中心点

    const onMouseMove = (e: MouseEvent) => {
      if (!this.dragging) return;
      this.updateAngle(e.clientX, e.clientY);
    };

    const onMouseUp = (e: MouseEvent) => {
      this.dragging = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      this.angleChanged.emit(this.angle);
      this.dialogRef.close(this.angle)
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    // 第一次旋转
    this.updateAngle(event.clientX, event.clientY);
  }

  /** 鼠标移动时更新角度 */
  onMouseMove(event: MouseEvent) {
    if (!this.dragging) return;
    event.preventDefault();
    this.updateAngle(event.clientX, event.clientY);
  }

  /** 鼠标抬起停止拖动 */
  onMouseUp(event: MouseEvent) {
    if (!this.dragging) return;
    event.preventDefault();
    this.dragging = false;
    this.angleChanged.emit(this.angle);

    this.dialogRef.close(this.angle)
  }

  /** 根据鼠标坐标计算角度 */
  private updateAngle(clientX: number, clientY: number) {
    const dx = clientX - this.centerX;
    const dy = clientY - this.centerY;
    let deg = Math.atan2(dy, dx) * 180 / Math.PI + 90; // 默认0度向上
    if (deg < 0) deg += 360;
    this.angle = Math.round(deg);
    this.cdr.markForCheck()
  }

}
