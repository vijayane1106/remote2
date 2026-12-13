import {ChangeDetectionStrategy, Component} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-setup-guide',
  imports: [MatIconModule],
  template: `
    <div class="grid gap-6 lg:grid-cols-2" data-testid="setup-guide">
      <!-- TV Network Control Setup -->
      <section class="rounded-2xl border border-white/10 bg-[#11151E] p-6">
        <h2 class="font-display text-lg font-semibold text-white">
          01. Enable Local Network Control on Your TV
        </h2>
        <p class="mt-1 text-sm text-slate-400">
          Ensure your phone and Smart TV share the same Wi-Fi router. No internet access or cloud accounts are needed.
        </p>

        <div class="mt-5 space-y-5 divide-y divide-white/10">
          <div class="pt-1">
            <h3 class="text-sm font-semibold text-emerald-400">
              Android TV & Google TV (Sony, Xiaomi/Mi, TCL, OnePlus, Vu, Realme, Hisense)
            </h3>
            <ol class="mt-2 list-inside list-decimal space-y-1.5 text-sm text-slate-300">
              <li>Open <span class="font-medium text-white">Settings &rarr; System &rarr; About</span> on the TV.</li>
              <li>Click <span class="font-medium text-white">Android TV OS build</span> 7 times to unlock Developer Options.</li>
              <li>Open <span class="font-medium text-white">Settings &rarr; System &rarr; Developer options</span>.</li>
              <li>Enable <span class="font-medium text-white">USB debugging</span> and <span class="font-medium text-white">Network debugging / ADB over Wi-Fi</span> (TCP port <span class="font-mono text-white">5555</span>).</li>
              <li>On first tap from the app, choose <span class="font-medium text-white">Always allow from this computer</span> on the TV prompt.</li>
            </ol>
          </div>

          <div class="pt-4">
            <h3 class="text-sm font-semibold text-sky-400">Samsung Tizen Smart TV (WS :8001)</h3>
            <ol class="mt-2 list-inside list-decimal space-y-1.5 text-sm text-slate-300">
              <li>Open <span class="font-medium text-white">Settings &rarr; General &rarr; External Device Manager &rarr; Device Connection Manager</span>.</li>
              <li>Set <span class="font-medium text-white">Access Notification</span> to First Time Only and tap Allow on the TV popup.</li>
            </ol>
          </div>

          <div class="pt-4">
            <h3 class="text-sm font-semibold text-indigo-400">LG WebOS Smart TV (WS :3000)</h3>
            <ol class="mt-2 list-inside list-decimal space-y-1.5 text-sm text-slate-300">
              <li>Open <span class="font-medium text-white">Settings &rarr; Network</span> and enable <span class="font-medium text-white">LG Connect Apps</span>.</li>
              <li>Accept the pairing prompt once; the app persists the returned <span class="font-mono text-white">client-key</span> locally.</li>
            </ol>
          </div>
        </div>
      </section>

      <!-- Flutter Build & APK Instructions -->
      <section class="rounded-2xl border border-white/10 bg-[#11151E] p-6">
        <h2 class="font-display text-lg font-semibold text-white">
          02. Build & Install the Standalone Android APK
        </h2>
        <p class="mt-1 text-sm text-slate-400">
          Copy the generated <span class="font-mono text-slate-200">flutter_app/</span> files into a Flutter project and build a release APK directly on your workstation.
        </p>

        <div class="mt-5 space-y-4">
          <div class="rounded-xl border border-white/10 bg-[#080B10] p-4">
            <p class="text-xs font-semibold text-slate-300">1. Bootstrap & Fetch Packages</p>
            <pre class="mt-2 overflow-x-auto font-mono text-xs text-emerald-300">flutter create --org com.lanremote offline_tv_remote
cd offline_tv_remote
# Replace pubspec.yaml, AndroidManifest.xml, Info.plist, and lib/
flutter pub get</pre>
          </div>

          <div class="rounded-xl border border-white/10 bg-[#080B10] p-4">
            <p class="text-xs font-semibold text-slate-300">2. Analyze & Build Split Release APK</p>
            <pre class="mt-2 overflow-x-auto font-mono text-xs text-emerald-300">flutter analyze
flutter build apk --release --split-per-abi</pre>
          </div>

          <div class="rounded-xl border border-white/10 bg-[#080B10] p-4">
            <p class="text-xs font-semibold text-slate-300">3. Install on Phone via USB or ADB</p>
            <pre class="mt-2 overflow-x-auto font-mono text-xs text-emerald-300">flutter install --release
# Output: build/app/outputs/flutter-apk/app-arm64-v8a-release.apk</pre>
          </div>

          <div class="flex items-start gap-3 rounded-xl border border-white/10 bg-[#171D29] p-4 text-xs text-slate-300">
            <mat-icon class="!text-[18px] shrink-0 text-emerald-400">verified_user</mat-icon>
            <p>
              All mDNS discovery (<span class="font-mono">bonsoir</span>), TCP/WebSocket sockets, and saved TV pairing keys (<span class="font-mono">shared_preferences</span>) stay 100% on your local LAN.
            </p>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class SetupGuide {}
