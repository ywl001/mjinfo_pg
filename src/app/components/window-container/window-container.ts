// window-container.component.ts
import { Component, Input, Output, EventEmitter, ElementRef, AfterViewInit, HostListener, ChangeDetectorRef } from '@angular/core';

@Component({
  selector: 'app-window-container',
  standalone: true,
  templateUrl: './window-container.html',
  styleUrls: ['./window-container.scss']
})
export class WindowContainer implements AfterViewInit {
  @Input() title = '窗口';
  @Output() close = new EventEmitter<void>();
  @Output() minimize = new EventEmitter<void>();

  isMaximized = false;
  private original = { x: 100, y: 60, w: 500, h: 400 };

  x = 100; y = 60; w = 500; h = 400;

  private dragging = false;
  private dragType: 'move' | 'right' | 'bottom' | 'corner' = 'move';
  private startX = 0; private startY = 0;
  private startPos = { x: 0, y: 0 };
  private startSize = { w: 0, h: 0 };

  private windowEl!: HTMLElement;

  constructor(
    private el: ElementRef,
    private cdr: ChangeDetectorRef
  ) {}

  ngAfterViewInit() {
    this.windowEl = this.el.nativeElement.querySelector('.window');
    this.original = { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  // 双击标题栏最大化/还原
  @HostListener('dblclick', ['$event'])
  onTitleBarDblClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (target.closest('.title-bar') && !target.closest('button')) {
      this.toggleMaximize();
    }
  }

  start(event: MouseEvent, type: 'move' | 'right' | 'bottom' | 'corner') {
    if (this.isMaximized) return;

    this.dragging = true;
    this.dragType = type;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.startPos = { x: this.x, y: this.y };
    this.startSize = { w: this.w, h: this.h };

    const move = (e: MouseEvent) => this.onMove(e);
    const up = () => {
      this.dragging = false;
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);

      this.x = parseInt(this.windowEl.style.left) || this.x;
      this.y = parseInt(this.windowEl.style.top) || this.y;
      this.w = this.windowEl.offsetWidth;
      this.h = this.windowEl.offsetHeight;
      this.cdr.detectChanges();
    };

    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
    event.preventDefault();
    event.stopPropagation();
  }

  private onMove(event: MouseEvent) {
    if (!this.dragging || !this.windowEl) return;
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;

    if (this.dragType === 'move') {
      const newX = this.startPos.x + dx;
      const newY = this.startPos.y + dy;
      this.windowEl.style.left = `${newX}px`;
      this.windowEl.style.top = `${newY}px`;
      this.x = newX;
      this.y = newY;
    } else {
      let newW = this.w;
      let newH = this.h;

      if (this.dragType === 'right' || this.dragType === 'corner') {
        newW = Math.max(400, this.startSize.w + dx);
        this.windowEl.style.width = `${newW}px`;
      }
      if (this.dragType === 'bottom' || this.dragType === 'corner') {
        newH = Math.max(300, this.startSize.h + dy);
        this.windowEl.style.height = `${newH}px`;
      }

      this.w = newW;
      this.h = newH;
    }
    this.cdr.detectChanges();
  }

  toggleMaximize() {
    this.isMaximized = !this.isMaximized;
    const content = this.el.nativeElement.querySelector('.content') as HTMLElement;

    if (this.isMaximized) {
      this.original = { x: this.x, y: this.y, w: this.w, h: this.h };
      this.x = 0; this.y = 0; this.w = window.innerWidth; this.h = window.innerHeight;
      this.windowEl.style.left = '0px';
      this.windowEl.style.top = '0px';
      this.windowEl.style.width = '100vw';
      this.windowEl.style.height = '100vh';

      requestAnimationFrame(() => {
        const child = content.firstElementChild as HTMLElement;
        if (child) {
          const r = child.getBoundingClientRect();
          const maxW = window.innerWidth - 60;
          const maxH = window.innerHeight - 83;
          content.style.width = `${Math.min(r.width, maxW)}px`;
          content.style.height = `${Math.min(r.height, maxH)}px`;
          content.style.margin = 'auto';
          content.style.padding = '30px';
          content.style.overflow = 'auto';
        }
      });
    } else {
      this.x = this.original.x; this.y = this.original.y;
      this.w = this.original.w; this.h = this.original.h;
      this.windowEl.style.left = `${this.x}px`;
      this.windowEl.style.top = `${this.y}px`;
      this.windowEl.style.width = `${this.w}px`;
      this.windowEl.style.height = `${this.h}px`;
      content.style.cssText = '';
    }
    this.cdr.detectChanges();
  }

  onContentMouseDown(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.title-bar') && !target.closest('.resize')) {
      event.stopPropagation();
    }
  }
}