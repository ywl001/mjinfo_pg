import { Injectable } from "@angular/core";
import { MatIconRegistry } from "@angular/material/icon";
import { DomSanitizer } from "@angular/platform-browser";

@Injectable({
  providedIn: 'root', // 全局单例
})
export class IconService {
  static readonly people = 'people';
  static readonly location = 'location';
  static readonly clear = 'clear';
  static readonly clear_over = 'clear_over';
  static readonly voice = 'voice';
  static readonly voice_over = 'voice_over';
  static readonly random = 'random';

  static readonly icons = {
    [IconService.people]: 'assets/icons/people.svg',
    [IconService.location]: 'assets/icons/location.svg',
    [IconService.clear]: 'assets/icons/clear.svg',
    [IconService.clear_over]: 'assets/icons/clear_over.svg',
    [IconService.voice]: 'assets/icons/voice.svg',
    [IconService.voice_over]: 'assets/icons/voice_over.svg',
    [IconService.random]: 'assets/icons/random.svg',
  } as const;

  constructor(
    private iconRegistry: MatIconRegistry,
    private sanitizer: DomSanitizer
  ) { }

  registerIcons(): void {
    Object.entries(IconService.icons).forEach(([name, url]) =>
      this.iconRegistry.addSvgIcon(name, this.sanitizer.bypassSecurityTrustResourceUrl(url))
    );
  }
}

export type IconName = keyof typeof IconService.icons;