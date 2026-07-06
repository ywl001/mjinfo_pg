import { TableName } from './../../../app-type';
import { AsyncPipe } from '@angular/common';
import { Component, ElementRef, EventEmitter, inject, Input, Output, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { catchError, map, Observable, of, shareReplay } from 'rxjs';
import { TreeNode } from '../../../app-type';
import { ApiService } from '../../../services/api.service';
import { AppStore } from '../../../services/app.store';
import { ConfigService } from './../../../services/config.service';
import { ResizeObserverDirective } from "../../../directives/resize-observer.directive";

@Component({
  selector: 'app-person-node',
  standalone: true,
  templateUrl: './person-node.component.html',
  styleUrl: './person-node.component.scss',
  imports: [AsyncPipe, ResizeObserverDirective]
})
export class PersonNodeComponent {

  // 在组件顶部
  private photoCache = new Map<number, Observable<string>>();

  apiService = inject(ApiService)
  configService = inject(ConfigService)

  memberPhoto!: Observable<any>;
  spousePhoto!: Observable<any>;

  y!: number;
  x!: number;

  width!: number;
  height!: number;

  private noPhoto!:Observable<any>


  @Input() id!: number;

  @ViewChild('root', { static: false }) rootDiv!: ElementRef;

  private resizeObserver!: ResizeObserver;

  @Output() sizeReady = new EventEmitter<{ width: number, height: number }>();

  spouses: TreeNode[] = []

  private _data!: TreeNode;
  get data(): TreeNode {
    return this._data;
  }

  isStart:boolean = false;

  @Input()
  set data(value: TreeNode) {
    this._data = value;
    this.isStart = this.store.familyTreeStartPeople()?.id === value.id
    this.noPhoto = of(this.data.sex === '男' ? 'assets/img/man.png' : 'assets/img/woman.png')
    this.memberPhoto = this.getPhoto(value.id); // 预计算

    this.spouses = value.spouse
      ? Array.isArray(value.spouse) ? value.spouse : [value.spouse]
      : [];
  }

  constructor(private dialog: MatDialog,private store:AppStore) { }

  ngAfterViewInit() {
    const el = this.rootDiv.nativeElement;
    this.sizeReady.emit({
      width: el.offsetWidth,
      height: el.offsetHeight
    });

    this.resizeObserver = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      this.sizeReady.emit({ width, height });
    });
    this.resizeObserver.observe(el);
  }

  // onResized(event:any){
  //   const { width, height } = event;
  //   this.sizeReady.emit({ width, height });
  // }

  getSpousePhoto(spouse: TreeNode): Observable<string> {
    return spouse.id ? this.getPhoto(spouse.id) : this.noPhoto
  }

  getPhoto(id: number): Observable<string> {
    if (!id || id <= 0) {
      return this.noPhoto;
    }

    if (!this.photoCache.has(id)) {
      const imageDir = this.configService.get('imageDir');
      this.photoCache.set(
        id,
        this.apiService.getRelatedImages(TableName.people,id).pipe(
          map(res => res.data),
          map(res => res.map(p => {
            p.image_url = imageDir + p.image_url;
            p.thumb_url = imageDir + p.thumb_url;
            return p;
          })),
          map(res => res[0].thumb_url),
          catchError(() => this.noPhoto),
          shareReplay(1) // 缓存结果，只发 1 次 HTTP
        )
      );
    }

    return this.photoCache.get(id)!;
  }

  onPersonClick(data: any) {
    if(this.store.isLogin()){
      this.store.relativeBasePeople.set({...data})
    }
  }

  onImgError(e: Event,sex:string) {
    // console.log('image error');
    (e.target as any).src = sex === '男' ? 'assets/img/man.png' : 'assets/img/woman.png'
  }

  // getConnectionPointLeft(index: number): number {
  //   const total = this.spouses.length;
  //   if (total === 0) return 50;
  //   const segment = 100 / (total + 1);
  //   return (index + 1) * segment;
  // }
}
