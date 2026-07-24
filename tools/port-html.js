// Ports the standalone Redline web app into www/index.html for the native
// Capacitor build: injects the native BLE shim and routes the "Connect strap"
// flow through window.RedlineBLE when running inside the app, while keeping the
// original Web Bluetooth path as a fallback for plain browsers.
//
// Usage: node tools/port-html.js <path-to-source-html>
// The produced www/index.html is committed; CI does not run this script.
const fs = require('fs');
const path = require('path');

const src = process.argv[2];
if (!src) { console.error('Usage: node tools/port-html.js <source.html>'); process.exit(1); }
let html = fs.readFileSync(src, 'utf8');

let applied = 0;
function replace(find, repl, label) {
  const idx = html.indexOf(find);
  if (idx === -1) { console.error('MISSING ANCHOR: ' + label); process.exit(2); }
  if (html.indexOf(find, idx + find.length) !== -1) {
    console.error('AMBIGUOUS ANCHOR (matches >1): ' + label); process.exit(3);
  }
  html = html.slice(0, idx) + repl + html.slice(idx + find.length);
  applied++;
  console.log('  ok: ' + label);
}

// 2) Show the "Connect strap" button when EITHER Web Bluetooth OR the native
//    plugin is available (Android WebView has no navigator.bluetooth).
replace(
  "  var bt=('bluetooth' in navigator);",
  "  var bt=(('bluetooth' in navigator) || !!(window.RedlineBLE&&window.RedlineBLE.isNative));",
  'renderSession bt availability'
);

// 3) Settings page: same availability check.
replace(
  "  var bt = ('bluetooth' in navigator);",
  "  var bt = (('bluetooth' in navigator) || !!(window.RedlineBLE&&window.RedlineBLE.isNative));",
  'settings page bt availability'
);

// 4) Settings page: replace the browser-only guidance with native-app wording.
replace(
  'For live Bluetooth on Android, open Redline in <b>Chrome</b> over <kbd>https</kbd> or from the saved file — Bluetooth is blocked inside embedded frames, where the Demo/Manual modes take over.',
  'Tap <b>Connect strap</b> when you start a workout to pair over Bluetooth. Demo and Manual modes are always available as a fallback.',
  'settings page copy'
);

// 5) Add the native connect function and route connectBluetooth() through it.
replace(
  'function connectBluetooth(){\n  if(!(\'bluetooth\' in navigator)){ toast("Web Bluetooth not available here"); return; }',
  'function connectBluetoothNative(){\n' +
  '  toast("Scanning for strap…");\n' +
  '  window.RedlineBLE.connect(\n' +
  '    function(value){ setHr(parseHR(value),"bt"); },\n' +
  '    function(){ if(SESSION) SESSION.hr.source="none"; toast("Strap disconnected"); updateHrUI(); },\n' +
  '    function(name){ if(SESSION) SESSION.deviceName=name; }\n' +
  '  ).then(function(name){\n' +
  '    if(!SESSION) return;\n' +
  '    SESSION.demo=false; SESSION.nativeBt=true; if(name) SESSION.deviceName=name;\n' +
  '    toast("Heart rate connected ✓"); state.lastDevice=name||"strap"; save();\n' +
  '    var db=document.getElementById("demoBtn"); if(db) db.classList.remove("active");\n' +
  '  }).catch(function(err){\n' +
  '    var m=(err&&err.message?err.message:"").toLowerCase();\n' +
  '    if(m.indexOf("cancel")>=0||m.indexOf("no device")>=0) return;\n' +
  '    toast("Couldn\'t connect: "+(err&&err.message?err.message:"error"));\n' +
  '  });\n' +
  '}\n' +
  'function connectBluetooth(){\n' +
  '  if(window.RedlineBLE&&window.RedlineBLE.isNative){ return connectBluetoothNative(); }\n' +
  '  if(!(\'bluetooth\' in navigator)){ toast("Web Bluetooth not available here"); return; }',
  'connectBluetooth native branch'
);

// 6) updateHrUI: use the native device name when present.
replace(
  '(s.device&&s.device.name?s.device.name:"strap")',
  '(s.deviceName||(s.device&&s.device.name)||"strap")',
  'updateHrUI device name'
);

// 7) finishSession: also tear down the native BLE connection.
replace(
  '  if(s.char){ try{ s.char.stopNotifications(); }catch(e){} }',
  '  if(s.char){ try{ s.char.stopNotifications(); }catch(e){} }\n' +
  '  if(s.nativeBt && window.RedlineBLE){ try{ window.RedlineBLE.disconnect(); }catch(e){} }',
  'finishSession native disconnect'
);

// The source is a Claude-artifact *fragment* (<style> + markup + <script>, no
// document shell). Wrap it into a standalone HTML document the WebView can load
// directly, add a mobile viewport + the native BLE shim, and inset the header
// below the Android status bar (edge-to-edge on target SDK 35).
const head = '<!DOCTYPE html>\n' +
  '<html lang="en">\n' +
  '<head>\n' +
  '<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">\n' +
  '<meta name="color-scheme" content="light dark">\n' +
  '<meta name="theme-color" content="#0e0f12">\n' +
  '<title>Redline</title>\n' +
  '<script src="native-ble.js"></script>\n' +
  '</head>\n' +
  '<body>\n';
const foot = '\n<style>/* native shell: keep sticky/overlay headers clear of the status bar */\n' +
  'html,body{background:var(--app);}\n' +
  '.topbar{padding-top:calc(16px + env(safe-area-inset-top, 0px));}\n' +
  '.ov-head{padding-top:calc(14px + env(safe-area-inset-top, 0px));}\n' +
  '</style>\n' +
  '</body>\n</html>\n';
html = head + html + foot;

const outDir = path.join(__dirname, '..', 'www');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
console.log('Applied ' + applied + ' edits, wrapped as full document -> www/index.html (' + html.length + ' bytes)');
