import {ChangeDetectionStrategy, Component, computed, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

import {FLUTTER_FILES, FlutterFileEntry} from '../data/flutter-files.generated';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-flutter-explorer',
  imports: [MatIconModule],
  template: `
    <div class="grid gap-6 lg:grid-cols-12" data-testid="flutter-explorer">
      <!-- Left Sidebar: File Tree -->
      <div class="rounded-2xl border border-white/10 bg-[#11151E] p-4 lg:col-span-4">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-sm font-semibold text-white">Flutter Project Files</h2>
          <span class="font-mono text-[11px] tabular-nums text-slate-400">
            {{ filteredFiles().length }} files
          </span>
        </div>

        <div class="mt-3 flex flex-wrap gap-1.5">
          @for (cat of categories; track cat) {
            <button
              type="button"
              (click)="selectedCategory.set(cat)"
              [class]="
                selectedCategory() === cat
                  ? 'rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 whitespace-nowrap'
                  : 'rounded-lg border border-white/10 bg-[#0B0E14] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white whitespace-nowrap'
              "
            >
              {{ cat }}
            </button>
          }
        </div>

        <div class="mt-4 space-y-1.5">
          @for (file of filteredFiles(); track file.path) {
            <button
              type="button"
              (click)="selectedPath.set(file.path)"
              [class]="
                activeFile().path === file.path
                  ? 'flex w-full items-start justify-between rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-left'
                  : 'flex w-full items-start justify-between rounded-xl border border-white/5 bg-[#0B0E14] p-3 text-left hover:border-white/15'
              "
            >
              <div class="min-w-0 pr-2">
                <p class="truncate font-mono text-xs font-semibold text-white">{{ file.path }}</p>
                <p class="mt-1 line-clamp-2 text-[11px] text-slate-400">{{ file.summary }}</p>
              </div>
              <span class="shrink-0 font-mono text-[10px] text-slate-500">{{ file.language }}</span>
            </button>
          }
        </div>
      </div>

      <!-- Right Pane: Complete Source Viewer -->
      <div class="flex flex-col rounded-2xl border border-white/10 bg-[#11151E] p-4 lg:col-span-8">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div class="min-w-0">
            <h3 class="truncate font-mono text-sm font-semibold text-white">
              {{ activeFile().path }}
            </h3>
            <p class="mt-0.5 text-xs text-slate-400">{{ activeFile().summary }}</p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              (click)="copyActiveFile()"
              class="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#171D29] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#1E2636]"
            >
              <mat-icon class="!text-[16px] text-emerald-400">
                {{ copied() ? 'check' : 'content_copy' }}
              </mat-icon>
              <span>{{ copied() ? 'Copied' : 'Copy File' }}</span>
            </button>
            <button
              type="button"
              (click)="downloadActiveFile()"
              class="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <mat-icon class="!text-[16px]">download</mat-icon>
              <span>Download</span>
            </button>
          </div>
        </div>

        <pre
          class="mt-3 max-h-[640px] flex-1 overflow-auto rounded-xl border border-white/10 bg-[#080B10] p-4 font-mono text-xs leading-relaxed text-slate-200"
        ><code>{{ activeFile().content }}</code></pre>
      </div>
    </div>
  `,
})
export class FlutterExplorer {
  protected readonly categories = ['All', 'Dart App', 'Services', 'UI & Widgets', 'Config & Manifests'];
  protected readonly selectedCategory = signal<string>('All');
  protected readonly selectedPath = signal<string>('lib/services/tv_controller.dart');
  protected readonly copied = signal<boolean>(false);

  protected readonly filteredFiles = computed<FlutterFileEntry[]>(() => {
    const cat = this.selectedCategory();
    if (cat === 'All') return FLUTTER_FILES;
    if (cat === 'UI & Widgets') {
      return FLUTTER_FILES.filter((f) => f.category === 'UI Screens' || f.category === 'Widgets');
    }
    if (cat === 'Config & Manifests') {
      return FLUTTER_FILES.filter(
        (f) => f.category === 'Config' || f.category === 'Manifests' || f.category === 'Guide',
      );
    }
    return FLUTTER_FILES.filter((f) => f.category === cat);
  });

  protected readonly activeFile = computed<FlutterFileEntry>(() => {
    const current = FLUTTER_FILES.find((f) => f.path === this.selectedPath());
    return current ?? this.filteredFiles()[0] ?? FLUTTER_FILES[0];
  });

  protected async copyActiveFile(): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(this.activeFile().content);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
    }
  }

  protected downloadActiveFile(): void {
    const file = this.activeFile();
    const filename = file.path.split('/').pop() ?? 'file.txt';
    const blob = new Blob([file.content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
