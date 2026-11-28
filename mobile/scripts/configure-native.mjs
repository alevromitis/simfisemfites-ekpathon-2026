// Run once after `cap add android|ios`. Makes the app portrait-only and phone-only, and adds the
// permissions it needs. Safe to run again.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const edit = (file, fn) => {
  if (!existsSync(file)) return;
  const before = readFileSync(file, 'utf8');
  const after = fn(before);
  if (after !== before) { writeFileSync(file, after); console.log('patched', file); }
};

// ---- Android
edit('android/app/src/main/AndroidManifest.xml', x => {
  if (!x.includes('android:screenOrientation')) x = x.replace('<activity', '<activity\n            android:screenOrientation="portrait"');
  for (const p of ['VIBRATE', 'POST_NOTIFICATIONS', 'SCHEDULE_EXACT_ALARM', 'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'INTERNET']) {
    if (!x.includes(`android.permission.${p}"`)) x = x.replace('</manifest>', `    <uses-permission android:name="android.permission.${p}" />\n</manifest>`);
  }
  return x;
});

// ---- iOS
edit('ios/App/App/Info.plist', x => {
  if (!x.includes('NSLocationWhenInUseUsageDescription')) {
    x = x.replace('</dict>\n</plist>', `\t<key>NSLocationWhenInUseUsageDescription</key>\n\t<string>Doko uses your location to find nearby stops and to tell you when to get off.</string>\n</dict>\n</plist>`);
  }
  // portrait only, on iPhone and iPad alike (the iPad entry is removed below)
  x = x.replace(/(<key>UISupportedInterfaceOrientations<\/key>\s*<array>)[\s\S]*?(<\/array>)/,
    '$1\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t$2');
  x = x.replace(/<key>UISupportedInterfaceOrientations~ipad<\/key>\s*<array>[\s\S]*?<\/array>\s*/, '');
  return x;
});
edit('ios/App/App.xcodeproj/project.pbxproj', x => x.replace(/TARGETED_DEVICE_FAMILY = "?1,2"?;/g, 'TARGETED_DEVICE_FAMILY = 1;')); // iPhone only
