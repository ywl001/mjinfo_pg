import { AppStore } from './../../services/app.store';
import { ChangeDetectorRef, Component, effect, ElementRef, EmbeddedViewRef, inject, Input, ViewChild, ViewContainerRef } from '@angular/core';
import * as d3 from 'd3';
import { flextree, FlextreeNode } from 'd3-flextree';
import { PersonNodeComponent } from './person-node/person-node.component';
import { Router } from '@angular/router';
import { NgClass } from '@angular/common';
// @ts-ignore
import domtoimage from 'dom-to-image-more';
import { TreeNode } from '../../app-type';

@Component({
  selector: 'app-family-chart',
  imports: [NgClass],
  templateUrl: './family-chart.html',
  styleUrl: './family-chart.scss'
})
export class FamilyChart {

  @Input() horizontal = false;

  private appStore = inject(AppStore)

  private resizeObserver!: ResizeObserver;

  data!: TreeNode | null

  @ViewChild('container', { static: true }) containerRef!: ElementRef;
  @ViewChild('componentLayer', { static: true }) componentLayerRef!: ElementRef;
  @ViewChild('componentLayer', { read: ViewContainerRef, static: true }) componentContainer!: ViewContainerRef;
  // >>> 新增：获取最外层 .root 元素的引用 <<<
  @ViewChild('root', { static: true }) rootRef!: ElementRef;

  private viewInited = false;
  private sizeMap = new Map<number, { width: number, height: number }>();

  switchCalss = 'btn-horizontal';
  private cdr = inject(ChangeDetectorRef)

  // D3 核心对象
  private svg!: d3.Selection<SVGSVGElement, unknown, null, undefined>;
  private g!: d3.Selection<SVGGElement, unknown, null, undefined>;
  private zoom!: d3.ZoomBehavior<SVGSVGElement, unknown>;
  private layoutRoot!: FlextreeNode<unknown>;

  // 边界和留白参数
  private EXPORT_PADDING = 60; // 导出时使用的边距
  private FIT_PADDING = 10; // FitToView 时使用的安全边距

  onClick() {
    this.horizontal = !this.horizontal
    this.switchCalss = this.horizontal ? 'btn-horizontal' : 'btn-vertical'
    this.tryRender();
  }

  constructor() {
    effect(() => {
      this.data = this.appStore.familyTreeData()
      if (this.data) {
        console.log(this.data)
        this.sortTreeData(this.data)
        this.tryRender()
      }
    })
  }

  private sortTreeData(node:TreeNode){
    if (Array.isArray(node.spouse) && node.spouse.length > 1) {
      this.sortChildrenBySpouses(node);
    }
  
    if (node.children) {
      for (const child of node.children) {
        this.sortTreeData(child);
      }
    }
  }

  //对多配偶的children，保证children的顺序和spouse一致
  private sortChildrenBySpouses(parent: TreeNode) {
    const spouses = parent.spouse ?? [];
    // 先按 spouse 顺序建立 map
    const spouseOrder = spouses.map(s => s.pid);

    // 根据 spouse id → children 分组
    const groups = new Map<string, any[]>();

    spouseOrder.forEach(pid => groups.set(pid, []));
    parent.children?.forEach(child => {
      const motherId = child.mother_id;
      const fatherId = child.father_id;

      // 找到匹配的 spouse id
      const matchId =
        spouseOrder.find(pid => pid === motherId || pid === fatherId) ?? null;

      if (matchId) {
        groups.get(matchId)!.push(child);
      } 
    });

    // 按 spouse 顺序输出 children
    const result: any[] = [];
    spouseOrder.forEach(id => {
      result.push(...groups.get(id)!);
    });

    // 覆盖原 children
    parent.children = result;
    return result;
  }

  ngAfterViewInit() {
    this.viewInited = true;
    this.tryRender();

    // 🏆 启动 ResizeObserver 监听父容器尺寸变化
    this.initResizeObserver();
  }

  /**
     * 初始化 ResizeObserver 并监听 #container 元素
     */
  private initResizeObserver() {
    // 确保浏览器支持该 API，并在布局对象存在时再执行 fitToView
    if (typeof ResizeObserver === 'undefined') return;

    // 创建 ResizeObserver 实例
    this.resizeObserver = new ResizeObserver(entries => {
      // entries 包含所有被观察且尺寸发生变化的元素
      for (const entry of entries) {
        // 仅在布局已完成且图表可见时执行 fit
        if (entry.target === this.containerRef.nativeElement && this.layoutRoot) {
          // 使用 setTimeout 延迟执行，确保在浏览器完成所有 DOM 更新后进行 fit
          setTimeout(() => {
            this.fitToViewAdaptive();
          }, 0);
        }
      }
    });

    // 开始观察 #container 元素
    this.resizeObserver.observe(this.containerRef.nativeElement);
  }

  ngOnChanges() {
    this.tryRender();
  }

  /**
     * Angular 生命周期钩子：组件销毁时停止监听，避免内存泄漏
     */
  ngOnDestroy() {
    if (this.resizeObserver) {
      this.resizeObserver.unobserve(this.containerRef.nativeElement);
      this.resizeObserver.disconnect();
    }
  }

  // =================================================================
  // === D3 布局与渲染 ===
  // =================================================================

  private tryRender() {
    if (!this.viewInited || !this.data) return;

    this.componentContainer.clear();
    this.sizeMap.clear();
    d3.select(this.containerRef.nativeElement).selectAll('svg').remove();

    const root = d3.hierarchy(this.data, (d: any) => d.children);
    const nodes = root.descendants();

    for (const node of nodes) {
      const compRef = this.componentContainer.createComponent(PersonNodeComponent);
      compRef.instance.data = node.data;
      compRef.instance.id = node.data.id;

      const domElem = (compRef.hostView as EmbeddedViewRef<any>).rootNodes[0] as HTMLElement;
      this.componentLayerRef.nativeElement.appendChild(domElem);

      compRef.instance.sizeReady.subscribe((size: { width: number, height: number }) => {
        this.sizeMap.set(node.data.id, size);
        node.data.width = size.width;
        node.data.height = size.height;
        this.checkAndLayout();
      });
    }
  }

  private checkAndLayout() {
    const expected = d3.hierarchy(this.data).descendants().length;
    if (this.sizeMap.size < expected) return;

    // 1. D3-Flextree 布局
    const layout = flextree({})
      .nodeSize((node: any) => {
        const w = node.data.width || 100;
        const h = node.data.height || 60;
        return this.horizontal ? [h + 40, w + 40] : [w + 40, h + 40]
      });

    this.layoutRoot = layout.hierarchy(this.data);
    layout(this.layoutRoot);

    // 2. 坐标规范化：解决图表被推到屏幕外的核心问题
    const minX = d3.min(this.layoutRoot.descendants(), (d: any) => d.x as number)!;
    const minY = d3.min(this.layoutRoot.descendants(), (d: any) => d.y as number)!;

    this.layoutRoot.each((d: any) => {
      d.x -= minX;
      d.y -= minY; // 确保所有节点的坐标都从 (0, 0) 附近开始
    });

    // 3. 初始 SVG 设置 (此时 SVG 尺寸并不重要，因为会被 FitToView 覆盖)
    d3.select(this.containerRef.nativeElement).selectAll('svg').remove();


    // 1. **计算图表的完整逻辑 BBox**
    //    这里使用 EXPORT_PADDING 确保 SVG 尺寸足够大，能包含所有内容。
    const bbox = this.calculateGraphBBox(this.EXPORT_PADDING);
    if (!bbox) return;

    const { graphWidth, graphHeight } = bbox;

    // 2. 移除旧的 SVG
    d3.select(this.containerRef.nativeElement).selectAll('svg').remove();

    // 3. 动态设置 SVG 的尺寸为图表内容的完整逻辑尺寸
    this.svg = d3.select(this.containerRef.nativeElement)
      .append('svg')
      .attr('width', graphWidth)    // 🏆 使用完整的逻辑宽度
      .attr('height', graphHeight); // 🏆 使用完整的逻辑高度

    this.g = this.svg.append('g');

    // 4. 绘制连线
    this.g.selectAll('path.link')
      .data(this.layoutRoot.links())
      .enter()
      .append('path')
      .attr('fill', 'none')
      .attr('stroke', (d: any) => {
        const parent = d.source.data;
        const hasMultipleSpouses = Array.isArray(parent.spouse) && parent.spouse.length > 1;
        return hasMultipleSpouses ? 'transparent' : '#ff0000';
      })
      .attr('stroke-width', 1)
      .attr('d', (d: any) => {
        const sx = this.horizontal ? d.source.y : d.source.x;
        const sy = this.horizontal ? d.source.x : d.source.y;
        const tx = this.horizontal ? d.target.y : d.target.x;
        const ty = this.horizontal ? d.target.x : d.target.y;

        if (this.horizontal) {
          const mx = (sx + tx) / 2;
          return `M${sx},${sy} L${mx},${sy} L${mx},${ty} L${tx},${ty}`;
        } else {
          const my = (sy + ty) / 2;
          return `M${sx},${sy} L${sx},${my} L${tx},${my} L${tx},${ty}`;
        }
      });

    // 5. 定位 Angular 节点组件
    this.layoutRoot.descendants().forEach((d: any) => {
      const el = this.componentLayerRef.nativeElement.querySelector(`[data-node-id="${d.data.id}"]`) as HTMLElement;

      if (el) {
        el.style.position = 'absolute';
        const x = this.horizontal ? d.y : d.x;
        const y = this.horizontal ? d.x : d.y;

        el.style.left = `${x - d.data.width / 2}px`;
        el.style.top = `${y - d.data.height / 2}px`;
      }
    });

    // 6. 设置 Zoom 行为
    this.zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 3])
      .on('zoom', (event) => {
        const t = event.transform;
        this.g.attr('transform', t.toString());
        this.componentLayerRef.nativeElement.style.transform =
          `translate(${t.x}px, ${t.y}px) scale(${t.k})`;
      });

    this.svg.call(this.zoom);

    // 8. 自动 Fit-on-Load
    // 延时调用确保 DOM 渲染完成，客户端尺寸准确
    setTimeout(() => {
      this.fitToViewAdaptive();
    }, 50);
  }

  // =================================================================
  // === 边界计算抽象 ===
  // =================================================================

  /**
   * 计算图表的精确边界框 (Bounding Box)，包含节点尺寸。
   * @param padding 额外的边距
   * @returns 包含 graphWidth/Height, offsetX/Y, nodeMinX/Y 的对象
   */
  private calculateGraphBBox(padding: number) {
    if (!this.layoutRoot) return null;

    const allNodes = this.layoutRoot.descendants().map((d: any) => {
      // 统一映射到 '屏幕' 坐标系
      return this.horizontal
        ? { x: d.y, y: d.x, width: d.data.height, height: d.data.width }
        : { x: d.x, y: d.y, width: d.data.width, height: d.data.height };
    });

    // 1. 计算 BBox (包含节点尺寸的边缘)
    const nodeMinX = d3.min(allNodes, (d: any) => d.x - d.width / 2)!;
    const nodeMaxX = d3.max(allNodes, (d: any) => d.x + d.width / 2)!;
    const nodeMinY = d3.min(allNodes, (d: any) => d.y - d.height / 2)!;
    const nodeMaxY = d3.max(allNodes, (d: any) => d.y + d.height / 2)!;

    // 2. 计算尺寸和偏移量
    const graphWidth = nodeMaxX - nodeMinX + padding * 2;
    const graphHeight = nodeMaxY - nodeMinY + padding * 2;
    const offsetX = -nodeMinX + padding;
    const offsetY = -nodeMinY + padding;

    return { graphWidth, graphHeight, offsetX, offsetY, nodeMinX, nodeMinY };
  }

  // =================================================================
  // === 功能按钮方法 ===
  // =================================================================

  fitToViewAdaptive() {
    if (!this.svg || !this.layoutRoot || !this.zoom) return;

    const containerEl = this.containerRef.nativeElement as HTMLElement;
    const rootEl = this.rootRef.nativeElement as HTMLElement;
    const btnContainerEl = rootEl.querySelector('.btn-container') as HTMLElement;

    // 获取实际的可用宽度和高度
    const viewWidth = rootEl.clientWidth; // 使用 root 的宽度作为可用宽度
    // 🏆 关键修正：用 root 的总高度 减去 按钮组的实际高度
    // 注意：如果您的 #container 设置了 flex-grow: 1，那么 containerRef.nativeElement.clientHeight 
    // 应该已经是可用高度了。但如果居中偏移，说明它被误读了。

    // 我们手动计算：root总高 - 按钮高
    const totalHeight = rootEl.clientHeight;
    // 获取按钮组的实际渲染高度
    const btnHeight = btnContainerEl ? btnContainerEl.offsetHeight : 0;

    console.log(totalHeight, btnHeight)

    const viewHeight = totalHeight - btnHeight; // 🏆 得到图表实际可用高度


    // const viewWidth = containerEl.clientWidth;
    // const viewHeight = containerEl.clientHeight;

    if (viewWidth === 0 || viewHeight === 0) return;

    // 使用抽象的边界计算
    const bbox = this.calculateGraphBBox(this.FIT_PADDING);
    if (!bbox) return;

    const { graphWidth, graphHeight, nodeMinX, nodeMinY } = bbox;

    // 1. 计算合适的缩放比例 (k)
    const scaleX = (viewWidth - 2 * this.FIT_PADDING) / graphWidth;
    const scaleY = (viewHeight - 2 * this.FIT_PADDING) / graphHeight;
    const k = Math.min(scaleX, scaleY, 1); // 限制最大放大倍数不能超过 1

    // 2. 计算平移量 (targetX, targetY)
    const targetX = -nodeMinX * k + (viewWidth - graphWidth * k) / 2;
    const targetY = -nodeMinY * k + (viewHeight - graphHeight * k) / 2;

    // 3. 应用新的 Zoom 变换
    const newTransform = d3.zoomIdentity.translate(targetX, targetY).scale(k);

    this.svg.transition().duration(750).call(this.zoom.transform, newTransform);


    setTimeout(() => {
      this.drawAllMultipleSpouseLinks();
    }, 500);
  }

  /**
   * 重置图表缩放为 1:1 原始比例，并居中显示。
   * @public
   */
  private zoomToOriginal() {
    if (!this.svg || !this.layoutRoot || !this.zoom) return;

    const containerEl = this.containerRef.nativeElement as HTMLElement;
    const viewWidth = containerEl.clientWidth;
    const viewHeight = containerEl.clientHeight;

    if (viewWidth === 0 || viewHeight === 0) return;

    // 使用抽象的边界计算
    const bbox = this.calculateGraphBBox(this.FIT_PADDING);
    if (!bbox) return;

    const { graphWidth, graphHeight, nodeMinX, nodeMinY } = bbox;

    const k = 1.0; // 设定缩放比例为 1:1

    // 1. 计算平移量 (使用 k=1.0 进行居中计算)
    const targetX = -nodeMinX * k + (viewWidth - graphWidth * k) / 2;
    const targetY = -nodeMinY * k + (viewHeight - graphHeight * k) / 2;

    // 2. 应用新的 Zoom 变换
    const newTransform = d3.zoomIdentity.translate(targetX, targetY).scale(k);

    this.svg.transition().duration(750).call(this.zoom.transform, newTransform);
  }

  /**
   * 导出图表为 PNG (包含 SVG 和 Angular 组件层，透明背景)
   */
  exportToPng() {
    if (!this.layoutRoot || !this.svg || !this.g) {
      console.error('Layout data, SVG or G element not available for export.');
      return;
    }

    const componentLayerEl = this.componentLayerRef.nativeElement as HTMLElement;
    const svgEl = this.svg.node();

    if (!svgEl) return;

    // 使用抽象的边界计算
    const bbox = this.calculateGraphBBox(this.EXPORT_PADDING);
    if (!bbox) return;

    const { graphWidth, graphHeight, offsetX, offsetY } = bbox;

    // 1. 创建临时的、没有尺寸和 overflow 限制的容器
    const tempContainer = document.createElement('div');
    tempContainer.style.position = 'absolute';
    tempContainer.style.top = '-9999px';
    tempContainer.style.left = '-9999px';
    tempContainer.style.width = `${graphWidth}px`;
    tempContainer.style.height = `${graphHeight}px`;
    tempContainer.style.overflow = 'visible';
    // 移除背景色，实现纯 PNG

    document.body.appendChild(tempContainer);

    // 2. 克隆并调整 SVG 和 ComponentLayer 的内容到临时容器
    const clonedSvg = svgEl.cloneNode(true) as SVGSVGElement;
    const clonedComponentLayer = componentLayerEl.cloneNode(true) as HTMLElement;

    // 应用整体偏移到 SVG 的 G 元素
    const gEl = d3.select(clonedSvg).select('g');
    gEl.attr('transform', `translate(${offsetX},${offsetY})`);

    // 调整克隆 ComponentLayer 中每个节点的位置
    this.layoutRoot.descendants().forEach((d: any) => {
      const clonedEl = clonedComponentLayer.querySelector(`[data-node-id="${d.data.id}"]`) as HTMLElement;
      if (clonedEl) {
        // 使用规范化后的布局坐标
        let left = this.horizontal ? d.y - d.data.width / 2 : d.x - d.data.width / 2;
        let top = this.horizontal ? d.x - d.data.height / 2 : d.y - d.data.height / 2;

        // 应用计算出的整体偏移量
        clonedEl.style.left = `${left + offsetX}px`;
        clonedEl.style.top = `${top + offsetY}px`;
        clonedEl.style.position = 'absolute';
      }
    });

    // 设置克隆 SVG 和 ComponentLayer 的尺寸和位置
    clonedSvg.setAttribute('width', `${graphWidth}`);
    clonedSvg.setAttribute('height', `${graphHeight}`);
    clonedSvg.style.position = 'absolute';
    clonedSvg.style.top = '0';
    clonedSvg.style.left = '0';

    clonedComponentLayer.style.position = 'absolute';
    clonedComponentLayer.style.top = '0';
    clonedComponentLayer.style.left = '0';
    clonedComponentLayer.style.transform = 'none';

    tempContainer.appendChild(clonedSvg);
    tempContainer.appendChild(clonedComponentLayer);

    // 3. 使用 dom-to-image-more 捕获图像
    domtoimage.toPng(tempContainer, {
      width: graphWidth,
      height: graphHeight,
      bgcolor: null // 纯 PNG 透明背景
    })
      .then((dataUrl: string) => {
        // 4. 下载图片
        const link = document.createElement('a');
        link.download = 'family_chart_export.png';
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      })
      .catch((error: any) => {
        console.error('oops, something went wrong with dom-to-image-more!', error);
      })
      .finally(() => {
        // 5. 清理临时容器
        document.body.removeChild(tempContainer);
      });
  }

  // =================================================================
  // === 辅助方法 ===
  // =================================================================

  private drawAllMultipleSpouseLinks() {
    const currentTransform = d3.zoomTransform(this.svg.node()!);

    this.layoutRoot.descendants().forEach((parentNode: any) => {
      if (!parentNode.children) return;
      const hasMultiple = Array.isArray(parentNode.data.spouse) && parentNode.data.spouse.length > 1;
      if (!hasMultiple) return;

      const isMother = parentNode.data.sex === '女';

      parentNode.children.forEach((childNode: any) => {
        const spousePid = isMother ? childNode.data.father?.pid : childNode.data.mother?.pid;
        if (spousePid) {
          this.drawMultipleSpouseLink(this.g, parentNode, childNode, spousePid, currentTransform);
        }
      });
    });
  }

  private drawMultipleSpouseLink(
    g: d3.Selection<SVGGElement, unknown, null, undefined>,
    parentNode: any,
    childNode: any,
    spousePid: string,
    transform: any
  ) {
    const familyEl = this.componentLayerRef.nativeElement.querySelector(
      `[data-node-id="${parentNode.data.id}"]`
    ) as HTMLElement;
    if (!familyEl) return;

    const pointEl = familyEl.querySelector(
      `.connection-point[data-mother-id="${spousePid}"]`
    ) as HTMLElement;
    if (!pointEl) return;

    // 必须使用 transform 参数进行反向计算，因为组件可能已经被用户缩放/平移
    const currentTransform = d3.zoomTransform(this.svg.node()!);
    const pointRect = pointEl.getBoundingClientRect();
    const svgRect = this.containerRef.nativeElement.getBoundingClientRect();

    // 逆向变换：屏幕坐标 → 布局坐标
    const sourceX = (pointRect.left + pointRect.width / 2 - svgRect.left - currentTransform.x) / currentTransform.k;
    const sourceY = (pointRect.bottom - svgRect.top - currentTransform.y) / currentTransform.k;

    const targetX = this.horizontal ? childNode.y : childNode.x;
    const targetY = this.horizontal ? childNode.x : childNode.y - childNode.data.height / 2;

    g.append('path')
      .attr('fill', 'none')
      .attr('stroke', '#666')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '5,5')
      .attr('d', `M${sourceX},${sourceY} L${targetX},${targetY}`);
  }

}