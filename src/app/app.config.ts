import { ApplicationConfig, inject, Injector, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';

import { AppInjector } from './services/app-injector';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { APP_BASE_HREF, PlatformLocation } from '@angular/common';
import { ConfigService } from './services/config.service';
import { loadingInterceptor } from './services/loading.Interceptor';
import { IconService } from './services/Icon.service';

// 1. 定义一个 Factory 函数来获取 <base href> 的值
function getBaseHref(platformLocation: PlatformLocation): string {
  // 从 DOM 中获取 <base href> 的值
  // 确保它在应用启动时是可用的
  return platformLocation.getBaseHrefFromDOM();
}

function initIcons(iconService: IconService) {
  return () => iconService.registerIcons();
}


export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    // provideRouter(routes),
    provideHttpClient(withInterceptors([loadingInterceptor])),
    provideAppInitializer(() => {
      const injector = inject(Injector);
      AppInjector.setInjector(injector);
    }),

    provideAppInitializer(() => {
      const config = inject(ConfigService);
      return config.load()
    }),

    provideAppInitializer(() => {
      const iconService = inject(IconService)
      return iconService.registerIcons()
    }),

    {
      provide: APP_BASE_HREF,
      useFactory: getBaseHref,
      deps: [PlatformLocation] // 依赖注入 PlatformLocation
    },

  ]
};
