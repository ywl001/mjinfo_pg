import { ChangeDetectorRef, Component, ElementRef, EventEmitter, OnInit, Output, ViewChild } from '@angular/core';
import { People } from '../../../app-type';
import { ResizeObserverDirective } from "../../../directives/resize-observer.directive";


@Component({
  selector: 'app-family',
  templateUrl: './room.component.html',
  styleUrls: ['./room.component.scss'],
  imports: [ResizeObserverDirective]
})
export class RoomComponent implements OnInit {

  private _x: number = 0;
  public get x(): number {
    return this._x;
  }
  public set x(value: number) {
    this._x = value;
    this.cdr.markForCheck();
  }
  private _y: number = 0;
  public get y(): number {
    return this._y;
  }
  public set y(value: number) {
    this._y = value;
    this.cdr.markForCheck();
  }

  w: number = 0;
  h: number = 0;

  roomName: string = '姚伟立';
  roomNumber: string = '';

  peoples: People[] | undefined

  @Output()
  sizeChagne: EventEmitter<any> = new EventEmitter();

  @Output()
  roomClick: EventEmitter<any> = new EventEmitter();

  private _data: any;
  public get data() {
    return this._data;
  }
  public set data(value) {
    this._data = value;
    // console.log(value)
    this.roomName = this.data.roomName;
  }

  @ViewChild('root', { static: true }) root!: ElementRef;

  constructor(private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
  }

  ngAfterViewInit() {
    const rect = this.root.nativeElement.getBoundingClientRect();
    this.onResized(rect);
  }

  onResized(event: any) {
    this.w = event.width;
    this.h = event.height;
    this.sizeChagne.emit({ w: this.w, h: this.h });
  }

  onClick() {
    this.roomClick.emit(this.data)
  }

}
