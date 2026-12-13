import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AppState } from './core/app-state';
import { OfflineIconRegistry } from './core/icon-registry';
import { PinLock } from './features/pin-lock/pin-lock';
import { ConverterWorkspace } from './features/workspace/converter-workspace';

@Component({
  selector: 'app-root',
  imports: [PinLock, ConverterWorkspace],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly state = inject(AppState);
  private readonly iconRegistry = inject(OfflineIconRegistry);

  constructor() {
    this.iconRegistry.registerAll();
  }
}
